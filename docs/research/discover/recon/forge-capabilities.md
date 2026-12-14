# Forge capabilities recon (for idea feasibility)

Access date for every source: 2026-12-14. Source markers: **[full]** = page fetched in full with WebFetch (note: WebFetch passes the page through a small summarising model, so exact wording should be re-checked before quoting in a submission); **[abstract]** = only a search-result summary was seen. The Confluence REST facts come from the official OpenAPI file read directly with curl + python (no summarising model).

Status vocabulary (Atlassian's own): EAP = selected participants, development environments only, not for production; Preview = open to all, allowed in production, breaking changes with as little as 1 month notice; GA = stable. Source: https://developer.atlassian.com/platform/forge/whats-coming/ [full, WebFetch].

## 1. Verdict table

| Capability | What the docs confirm | Status | Feasibility risk |
|---|---|---|---|
| Confluence product events | `avi:confluence:updated:page`, `created:page`, comment, label, attachment events, etc. Payload has `content.id`, `title`, `space`, `version.number`; **no body** | No status label on page (treated as GA; unconfirmed) | Low |
| Jira product events | `avi:jira:created/updated/deleted/assigned:issue`, `commented:issue`, `created/deleted:issuelink`, version events incl. `released:version`. `updated:issue` carries a `changelog` | No label (treated as GA; unconfirmed) | Low |
| Event latency | Trigger events "may take up to 3 minutes" and are queued, not real time | Documented | **Medium for any "within one minute" demo claim** |
| Confluence page versions and content | `GET /wiki/api/v2/pages/{id}?version=N&body-format=...`, `GET /pages/{id}/versions`, `GET /pages/{page-id}/versions/{version-number}`; scope `read:page:confluence` | Current (OpenAPI) | Low. No server-side diff: the app must diff bodies itself |
| Storage: KVS + Custom Entity Store | 240 KiB per value, 500-char keys, 20 entities, 7 indexes per entity | No label (treated as GA) | Low |
| Storage: Forge SQL | 1 GiB production, 128 MiB development, 200 tables | No label on limits page; status unconfirmed | Low-medium (extra learning) |
| Scheduled triggers | Intervals `fiveMinute`, `hour`, `day`, `week`; max 5 per app; up to 900 s | No label | Low |
| UI Kit / Custom UI | Both documented; UI Kit = `@forge/react` components only; Custom UI = any framework in an iframe | Core is unlabelled; UI Kit worker runtime is EAP (avoid) | Low |
| `rovo:agent` + `action` | Prompt + actions, appears in Chat, editor `/ai`, Automation | No label on page; GA status **unconfirmed** | Medium: needs a site with Rovo |
| `rovo:skill` | Reusable instructions bundle referencing actions | **Preview** | Medium |
| `rovo:mcp` | Exposes the app's `action` modules as MCP tools at `https://mcp.atlassian.com/forge/<appId>` | **Preview** | Medium: admin must enable external exposure |
| `rovo:agentConnector` | Bridges a remote A2A 1.0 agent hosted outside Atlassian into Jira | No label; status unconfirmed | **High** for this team (needs external hosting) |
| Teamwork Graph API (read) | GraphQL; curated queries or pre-registered (persisted) Cypher; `asUser()` only; per-object-type scopes | **Preview** | **High**: silent failures, org-admin install |
| Teamwork Graph connectors (write) | Ingest *external* objects with `@forge/teamwork-graph`; Jira-installed apps only | Status **unconfirmed** (no banner) | High, and a poor fit unless the idea has an external data source |
| Forge LLMs (`@forge/llm`) | Claude Haiku/Sonnet/Opus tiers | Preview per a community announcement [abstract]; docs page has no banner | **No free tier**: billed to the developer |
| Installation link | Developer console > Distribution > Sharing; needs production deploy; site admin installs | Documented | Low, with one trap (see 9) |

## 2. Product event triggers

**Confluence.** 76 events are listed, including `avi:confluence:created:page`, `avi:confluence:updated:page`, `trashed/restored/deleted/moved/copied/archived:page`, `created/updated/deleted:comment`, `added/removed:label`, attachment and custom-content events. Most need scope `read:confluence-content.summary`. The `updated:page` payload carries `content.id`, `title`, `space`, `history`, `version.{by, when, number}`, plus `updateTrigger`, `selfGenerated`, `suppressNotifications`. There is no body field, so the app must make a follow-up REST call. Live docs do not fire `updated:page`; they use `started`, `snapshotted`, `published`. User display names and emails are masked in payloads (accountId only). Source: https://developer.atlassian.com/platform/forge/events-reference/confluence/ [full, WebFetch].

**Jira.** `avi:jira:created:issue`, `updated:issue`, `deleted:issue`, `assigned:issue`, `viewed:issue`, `mentioned:issue`, `commented:issue`, `mentioned:comment`, `deleted:comment`, `created/deleted:issuelink`, and version events `created/updated/deleted/released/unreleased/archived/unarchived/moved/merged:version`. Scope `read:jira-work`. `updated:issue` includes `changelog` (with human-readable `fromString`/`toString` only for a fixed field list including `status`, `description`, `fixVersions`), and custom fields only if they total 25 KB or less. One user action can fire several overlapping events; check `selfGenerated` to avoid loops. Source: https://developer.atlassian.com/platform/forge/events-reference/jira/ [full, WebFetch].

**Trigger module behaviour.** Filters: `ignoreSelf`, `expression`, `appIsLicensed`. Handlers run as the app system user, not as the user who caused the event. Documented delay: events "may take up to 3 minutes to reach your app". Sources: https://developer.atlassian.com/platform/forge/manifest-reference/modules/trigger/ and https://developer.atlassian.com/platform/forge/events/ [both full, WebFetch].

**Not confirmed:** delivery guarantee (at-least-once vs at-most-once), ordering, and retry behaviour for product events are not stated on the pages read. Design handlers to be idempotent and add a scheduled reconciliation pass.

## 3. Confluence page versions and content

From the official Confluence v2 OpenAPI file (https://dac-static.atlassian.com/cloud/confluence/openapi-v2.v3.json, read directly with curl, [full]):

- `GET /pages/{id}` accepts `body-format` and `version` ("Allows you to retrieve a previously published version. Specify the previous version's number to retrieve its details") and `include-versions`.
- `GET /pages/{id}/versions` lists versions, with `body-format`, `cursor`, `limit`, `sort`.
- `GET /pages/{page-id}/versions/{version-number}` returns version details.
- All three need OAuth scope `read:page:confluence`.

Implication for a spec-drift style idea: pinning "issue X was built against page P at version N" and later fetching version N and version M to compare is supported. There is **no diff endpoint**; section-level diffing (for example splitting storage/ADF by headings and hashing each section) is the team's own code, which is also the non-trivial, non-LLM core the rubric asks for.

Not verified: which `body-format` values are returned for historical versions in practice (storage vs `atlas_doc_format`). Test on day 1.

## 4. Storage

- **KVS and Custom Entity Store:** key up to 500 characters; value up to 240 KiB; object depth 31; 1000 requests/s and 4000 reads plus 4000 writes per minute per installation (counted per 10 KB); transactions up to 25 operations / 4 MB; custom entities: 20 per app, 7 indexes and 50 attributes each; queries up to 100 conditions. Source: https://developer.atlassian.com/platform/forge/limits-kvs-ce/ [full, WebFetch].
- **Forge SQL:** 1 GiB (production), 256 MiB (staging), 128 MiB (development); 200 tables; 150 DML requests/s; 25 DDL requests/min; 62.5 s total query time per minute. Not supported in Government Cloud. Release status not stated on the page. Source: https://developer.atlassian.com/platform/forge/limits-sql/ [full, WebFetch].
- **Object Store:** exists for binary data; limits not read. Status unconfirmed.
- **Scoping and retention:** storage is automatically scoped per installation; data survives 28 days after uninstall; a reinstall is a new, empty installation. Source: https://developer.atlassian.com/platform/forge/runtime-reference/storage-api/ [full, WebFetch].
- **Consequence:** a 240 KiB value cap means full page bodies of large specs may not fit in one KVS value. Store per-section hashes and version numbers, and re-fetch bodies from Confluence on demand.

## 5. Scheduled triggers, invocation limits, async

- **Scheduled trigger:** intervals `fiveMinute`, `hour`, `day`, `week`; up to five per app; first run about 5 minutes after deploy; default 55 s, up to 900 s with `timeoutSeconds`; no user context; failed runs are not retried; rare duplicate runs are possible. Source: https://developer.atlassian.com/platform/forge/manifest-reference/modules/scheduled-trigger/ [full, WebFetch].
- **Runtime limits:** 25 s for UI-invoked (resolver) functions; 55 s for web triggers and for `action` / `rovo:agentConnector` modules; 900 s maximum for async event consumers and scheduled triggers. Memory 512 MB default, 1024 MB max. Invocation payload 5 MB; front-end request 500 KB. Rate: 1200 invocations/min per user, 7000/min per install. Source: https://developer.atlassian.com/platform/forge/limits-invocation/ [full, WebFetch]. **The timeout for product-event trigger functions is not named on that page: unverified.**
- **Async events (`@forge/events` queue + `consumer` module):** 50 events and 200 KB per push; delay up to 900 s; at-least-once delivery; consumer up to 900 s. This is the documented way to do work longer than 25 s. Source: https://developer.atlassian.com/platform/forge/runtime-reference/async-events-api/ [full, WebFetch].
- **Cost:** free monthly allowance of 200,000 GB-seconds of function time, 0.1 GB KVS reads, 0.1 GB KVS writes, 1 hour SQL compute. A payment method must be on file. A hackathon app should stay inside the allowance, but this was not measured. Source: https://developer.atlassian.com/platform/forge/forge-platform-pricing/ [full, WebFetch].

## 6. UI: UI Kit versus Custom UI

- **UI Kit:** React with components from `@forge/react` only; no raw HTML, no DOM access, no portals or forwarded refs; ten standard hooks supported; renders natively so it looks like Atlassian UI with no styling effort. Not available in Jira workflow condition/validator/post-function modules. The worker runtime for UI Kit is EAP and cannot be deployed to production: do not opt in. Source: https://developer.atlassian.com/platform/forge/ui-kit/ [full, WebFetch].
- **Custom UI:** any front-end framework, static bundle served in an iframe under a CSP; all assets must be in the resource directory; no direct external fetch; talks to the backend with `invoke` from `@forge/bridge`. Source: https://developer.atlassian.com/platform/forge/custom-ui/ [full, WebFetch].
- **Trade-off for this team:** UI Kit is faster to a coherent, native-looking result (helps the Design criterion) but cannot render a custom visual diff or graph. Custom UI is what a React team already knows but costs build setup and styling time. A `Frame` component lets a UI Kit app embed one Custom UI island, which is a reasonable middle path: UI Kit for panels and settings, one Custom UI view for the diff.

## 7. Rovo modules

**`rovo:agent`.** Properties: `key`, `name` (30 characters max), `description`, `icon`, `prompt` (inline or file), `conversationStarters`, `actions`, `skills` (Preview), `followUpPrompt`. Surfaces: Chat panel in Jira and Confluence, editor `/ai`, and Automation rules. An app-based agent only sees data in the workspace where the app is installed. Atlassian safety-screens agents and may block deployment. The page carries no release label. Source: https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent/ [full, WebFetch].

**`action`.** Backed by a Forge function (or a remote endpoint). Required: `key`, `name`, `function`, `actionVerb` (`GET`/`CREATE`/`UPDATE`/`DELETE`/`TRIGGER`), `description`, `inputs` (types `string`, `integer`, `number`, `boolean`). 5 MB data limit. Agents invoked from Automation rules will not run non-`GET` actions. Inputs can be hallucinated, so never trust them for authorisation; read `accountId` from `context`. Source: https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/ [full, WebFetch].

**Who pays.** "Rovo credits are paid by the customer's organization, not the developer"; the developer pays only for the Forge function time its actions use. This matches the team's no-budget constraint, in contrast to Forge LLMs, which have a 0-credit free allowance. Source: https://developer.atlassian.com/platform/forge/forge-platform-pricing/ [full, WebFetch].

**Opening the agent from the app UI.** `rovo.open({type: 'forge', agentKey, agentName, prompt})` and `rovo.isEnabled()` in `@forge/bridge`; supported in all Jira and Confluence modules. Source: https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/rovo/ [full, WebFetch].

**`rovo:skill` (Preview).** A directory with `SKILL.md` plus `dependencies.tools` listing actions from the same app; cannot be invoked by name during Preview; no executable scripts. Source: https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-skill/ [full, WebFetch].

**`rovo:mcp` (Preview).** One per app; `tools` is a list of up to 50 `action` keys. The Forge app itself is the MCP server, reachable at `https://mcp.atlassian.com/forge/<appId>`; consumers are custom agents in Rovo Studio and third-party MCP clients over OAuth 2.1. External exposure is off by default and a site/org admin must turn tools on under Atlassian Administration > Apps > Sites > site > Connected apps. Sources: https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/ and https://developer.atlassian.com/platform/forge/build-a-hello-world-rovo-mcp/ [both full, WebFetch]. The tutorial needs `@forge/cli` 13.3.0 or later.

**Deadline-adjacent rule.** From 5 January 2027, apps defining `rovo:mcp` or `rovo:skill` must also define `app.rovo` metadata or deployments may be blocked. After the submission deadline, but relevant if judging or Marketplace review continues into January. Same two sources.

**`rovo:agentConnector`.** For a remote agent speaking A2A 1.0 over JSON-RPC, hosted on the developer's own infrastructure; Jira only. Not a fit for a no-budget team unless there is already a hosted agent. Source: https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent-connector/ [full, WebFetch].

**Practical consequence: the bonus prizes stack cheaply.** Because `rovo:mcp` only lists existing `action` keys, an app that already has a `rovo:agent` with well-designed `GET` actions can add an MCP server with a few manifest lines. The same actions serve the Rovo agent prize and the MCP prize.

**Community-reported limits (not official; one developer's tests, Nov 2026):** in Rovo chat, action responses failed at about 1.1 MB and attempts were stopped after about 20 s, tighter than the documented 5 MB and 55 s; non-`GET` actions were unreliable in chat; an action opened from Atlassian Home chat ran against a different installation with empty storage. Source: https://community.developer.atlassian.com/t/reading-the-teamwork-graph-api-from-a-forge-rovo-agent-the-failures-that-return-http-200-or-an-empty-list/103629 [full, WebFetch]. Treat as a warning to keep actions small, fast and read-only.

## 8. Teamwork Graph

**Read side (API): Preview.** "The Teamwork Graph API is available through Forge's Preview release phase" (page updated 9 Dec 2026). Readable object types include Jira work item, sprint, version, board, comment, worklog; Confluence page, blogpost, comment, space, whiteboard, database; Atlassian goal, project, team, user; Compass, Loom, Focus objects; and a set of `External*` types fed by connectors. Source: https://developer.atlassian.com/platform/teamwork-graph/api-reference/object-types/overview/ [full, WebFetch].

How it is called: `requestTeamworkGraph` from `@forge/bridge`, or from the backend via `@forge/api` with `asUser()` only (not as the app). GraphQL, using curated queries or a persisted Cypher query registered once ahead of time; raw Cypher at request time is not available to new apps. Scopes are per object type, for example `read:graph:issue:jira`, `read:graph:page:confluence`, `read:graph:user:atlassian`. Source: https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/requestTeamworkGraph/ [full, WebFetch].

Restrictions: only for apps installed into Jira or Confluence; installing an app with graph scopes needs **org admin** rights; the design "may change before general availability with a 1 month notice". Source: https://developer.atlassian.com/platform/teamwork-graph/limitations-and-considerations/ [full, WebFetch; page dated Sep 2025, so possibly stale].

Consequences that matter for ideas:
- `asUser()` only means the graph **cannot be read from a product-event trigger or a scheduled trigger** (no user context there). Graph reads fit in UI resolvers and Rovo actions, not in background detection. (Inference from the two documented facts; not stated in one sentence by the docs.)
- Missing scopes "can cause empty or partial results without an error" (https://developer.atlassian.com/platform/teamwork-graph/querying-ingested-data/ [full, WebFetch]). The community write-up above adds: a missing operation name returns HTTP 200 with a `DataFetchingException`; curated queries page at 25 rows; rate-limited calls can look like empty results; persisted-query registration only worked from a logged-in browser session (community-reported, unverified).

**Write side (connectors): status unconfirmed.** The `graph:connector` module page has no release banner. It ingests objects from *external* tools using `@forge/teamwork-graph` (`setObject` etc.), with scopes `write:object:jira`, `read:object:jira`, `delete:object:jira`; connectors are only available for apps installed into Jira; an admin connects them in Atlassian Administration. Ingested data shows up in Search, Rovo Chat, Rovo Agents and Analytics. Rate limit: 100 objects per `setObject` request, 1500 objects/min (50,000 with `BACKFILL`). Not every connector type can be queried back through the API (Project, Space, Video and Test types cannot). The docs forbid ingesting emails, calendar entries, HR data, and regulated health or financial data. Sources: https://developer.atlassian.com/platform/forge/manifest-reference/modules/teamwork-graph-connector/, https://developer.atlassian.com/platform/teamwork-graph/rate-limits/, https://developer.atlassian.com/platform/teamwork-graph/querying-ingested-data/ [all full, WebFetch].

**What cannot be done (as far as the docs read show):** no documented way to write new relationships between native Jira and Confluence objects into the graph. "Connects data into the graph" for the bonus prize therefore means an external-source connector; "consumes data from the TWG API" means read queries. For Jira/Confluence-only ideas, the credible Teamwork Graph angle is read-only consumption.

Conflict noted: one search summary said an object-types page describes the API as EAP; the live overview page fetched today says Preview. The fetched page is the more recent evidence.

## 9. Sharing with an installation link, and the test site

- **Steps:** `forge deploy -e production`; developer console > app > Distribution > Edit > choose "Sharing"; select the Atlassian apps; copy the link. Only a site admin can install. Generating a new link permanently disables the old one. Source: https://developer.atlassian.com/platform/forge/distribute-your-apps/ [full, WebFetch].
- **Trap with the Marketplace bonus:** apps "submitted for Marketplace listing can't be shared via installation link"; the documented workaround is a second, unlicensed copy of the app for link sharing. Marketplace review aims for a decision "within one week", which is the whole build window. Sources: same page and https://developer.atlassian.com/platform/marketplace/listing-forge-apps/ [full, WebFetch].
- **Jira + Confluence in one app:** needs an `app.compatibility` block; only Jira and Confluence supported; exactly one required product; restricted to a single site; and multi-app apps "can only be listed on Marketplace as paid apps; free listings are not supported". The page read has no status banner, while the `rovo:agent` page calls multi-app compatibility a preview. Source: https://developer.atlassian.com/platform/forge/app-compatibility/ [full, WebFetch]. Whether one manifest can subscribe to Confluence events and call Jira REST in the same handler is implied by the multi-product example but **not stated**: verify on day 1.
- **Rovo on test sites:** a 23 Nov 2026 community thread from a Codegeist entrant reports no Rovo on a new free Cloud Developer Bundle site; the reply says "The Cloud developer site does not include Rovo" and recommends a demo development site (https://community.developer.atlassian.com/t/rovo-agents-chat-not-appearing-on-new-cloud-developer-bundle-site-cant-test-forge-rovo-agent-rovo-mcp-app-for-codegeist/104157 [full, WebFetch]; the replier's Atlassian role was not confirmed). The official page says a demo site (`forge site provision`, `forge install --demo-site`) includes enterprise Jira, Confluence, JSM and Rovo with seeded data, lasts 90 days, one per developer, and the pool can run out of capacity (https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/ [full, WebFetch]).

## 10. Learning cost for a team that knows React but not Forge

These are estimates from reading the docs, not measurements. Setup needs Node 22.x or 24.x LTS, `npm i -g @forge/cli`, an API token, `forge login`; the loop is `forge create` > `forge deploy` > `forge install` > `forge tunnel` (https://developer.atlassian.com/platform/forge/getting-started/ [full, WebFetch]).

| Item | Estimate | Why |
|---|---|---|
| Tooling, demo site, hello world | 0.5 day for the whole team | Short official tutorial; one demo site per developer |
| Manifest, scopes, modules, `forge tunnel` | 0.5-1 day | New concepts: every scope change needs `forge install --upgrade` and admin consent |
| UI Kit | 0.5 day | React syntax, but a closed component set |
| Custom UI + bridge | 0.5-1 day | Familiar React, unfamiliar CSP and `invoke` plumbing |
| Triggers, REST calls (`requestJira`/`requestConfluence`), KVS | 1 day | App-user permissions and event delay are the usual surprises |
| `rovo:agent` + actions | 1 day | Template exists (`forge create --template rovo-agent-rovo`); prompt iteration is slow because each change needs a redeploy |
| `rovo:mcp` on top of existing actions | 0.25-0.5 day | Manifest-only, plus admin enablement and a client test |
| Teamwork Graph read | 1-2 days, high variance | Preview, silent failures, org-admin install, query registration |
| Teamwork Graph connector | 2+ days | Only sensible with a real external source |
| Production deploy, share link, fresh-site test | 0.5 day | Must be rehearsed before the video |

Realistic budget: about 3 of the 8 days go to platform learning if the team splits it (one person on UI, one on triggers/storage, one on Rovo). That leaves room for one core mechanism plus a Rovo agent and MCP exposure. Adding Teamwork Graph on top is a stretch goal, not a base plan.

## 11. Implications for the four candidate ideas (capability view only)

- **Spec drift detector:** every building block is confirmed (page-updated event with version number, historical version bodies, KVS, Jira issue panel, Rovo agent with `GET` actions). Weak points: up-to-3-minute event delay, no native diff, and the Jira+Confluence single-app compatibility constraints.
- **Decision memory:** events and storage are fine; "detect a contradiction" has no non-LLM primitive on the platform, so it leans on either Rovo (customer pays) or Forge LLMs (team pays). Highest risk of being judged a prompt wrapper.
- **Capstone supervision evidence:** Jira changelog events and Confluence version authors give contribution evidence; payloads mask personal data to accountIds; a demo must use synthetic users. Teamwork Graph read (`atlassianUserAssignedJiraWorkItems`-style curated queries) is a natural fit but is Preview.
- **Release readiness gate:** version events (`released:version` etc.) and issue queries are confirmed. Build/deployment evidence would need DevOps data or a connector, which is the expensive part.

## 12. Flagged: preview, EAP or unconfirmed

- Preview: `rovo:mcp`, `rovo:skill`, Teamwork Graph API, `requestTeamworkGraph`, Forge Containers, `global` full page module, UI Kit manual packaging.
- EAP (do not use): UI Kit worker runtime, `global:ui` (listed as EAP in one place and Preview in another), user-based billing.
- Unconfirmed status: `rovo:agent`, `action`, `rovo:agentConnector`, `graph:connector`, Forge SQL, Object Store, Forge LLMs (Preview per search summary only), multi-app compatibility.
- Unconfirmed behaviour: product-event delivery guarantees and trigger function timeout; `body-format` availability for old page versions; whether Rovo's practical action limits are 1 MB / 20 s; whether judges get a Rovo-enabled site; how many sites a share link can be installed on.
