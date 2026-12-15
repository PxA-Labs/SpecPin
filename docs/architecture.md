# Architecture

> **Status (stage 3): the app is written and unit-tested, but it has not been deployed or run on a real Atlassian site.** The comparison engine and the app code pass `SPECPIN_STRICT=1 npm test` on fakes. Whatever needs a real site is listed under [Not yet verified on a real site](#not-yet-verified-on-a-real-site) and in section 18 of [`contracts/stage-3-app.md`](contracts/stage-3-app.md). Update this document when the design changes.

## Goals

- Tell the assignee of a Jira issue when the specific part of a Confluence page they rely on has changed, and stay quiet otherwise.
- Work on a freshly installed site with no existing data.
- Keep the core deterministic and unit-testable, with no LLM call in the comparison path.

## Non-goals

- Managing requirements as objects. SpecPin works on ordinary Confluence pages.
- Judging whether a change *matters*. SpecPin reports that text changed and shows it; a person decides.
- Tracking changes from Jira to Confluence (the opposite direction).

## Components

What is built in `specpin/` as of stage 3. The stage 3 spec, [`contracts/stage-3-app.md`](contracts/stage-3-app.md), governs the details.

| Component | Forge module | Files | Responsibility |
|---|---|---|---|
| Issue panel | `jira:issuePanel` (UI Kit) | `src/frontend/panel/` | Pin an issue to up to 20 sections of a page; show state per section; Acknowledge, Re-pin, Remove pin, Check now |
| Page byline | `confluence:contentBylineItem` (UI Kit) | `src/frontend/byline/` | List the issues pinned to the page being viewed and which are flagged |
| Overview | `jira:globalPage` (UI Kit) | `src/frontend/overview/` | List flagged issues across the site. First thing to cut if time runs out |
| Page-updated handler | `trigger` on `avi:confluence:updated:page` | `src/adapters/trigger.js`, `src/core/page-check.js` | Fetch the new page version once, compare every pin on that page, store the verdicts |
| Resolvers | `function` via `@forge/resolver` | `src/adapters/resolvers.js` | Nine backend calls for the three screens. Every answer is `{ ok, data }` or `{ ok: false, error }` |
| Pin logic | none (plain JavaScript) | `src/core/pin-service.js`, `pin-model.js`, `pin-store.js`, `validate.js`, `errors.js` | Use cases, the merged pin view, storage keys, input validation |
| Read models | none | `src/core/page-summary.js` | Byline and overview data |
| Comparison engine | none (no Forge imports) | `src/engine/` | Split a page into sections, normalise text, compare two versions. Finished and merged |
| Forge adapters | n/a | `src/adapters/` | The only files that import `@forge/*`: storage (`kvs`), Confluence client, Jira client, trigger, resolvers |
| Pin store | Forge key-value storage (`@forge/kvs`, scope `storage:app`) | `src/adapters/kvs-storage.js` | See [Storage](#storage) |
| Agent action | `rovo:agent` with one `action` (read-only) | not built | Return an issue's pin state to a Rovo agent |

### Layers

```text
frontend (UI Kit) --invoke--> adapters/resolvers.js --> core/* --> engine/*
Confluence event  ---------> adapters/trigger.js    --> core/* --> engine/*
                             adapters/* are the only files that import @forge/*
```

`core/` receives storage, the Confluence client, the Jira client and the clock as parameters. That is why `test/unit/integration.test.js` can run the whole loop with in-memory fakes and no Atlassian site.

### Who acts as whom

| Call | Runs as | Why |
|---|---|---|
| Resolvers reading Confluence or Jira | The user (`api.asUser()`) | Confluence and Jira then apply that user's permissions. A user who cannot open a page sees the pin's state but no heading titles |
| The trigger reading a page | The app (`api.asApp()`) | No user is present |

The app writes nothing to Jira or Confluence. It has no `webtrigger`, no external fetch permission and no remote backend, so it keeps "Runs on Atlassian" eligibility.

## Comparison engine

> **Source of truth:** [`docs/contracts/README.md`](contracts/README.md) (interface, sectioning, normalisation, matching, verdicts). The summary below is only an overview.

The engine is a set of pure functions so it can be tested without Forge.

1. **Sectionise.** Walk the page body in Atlassian Document Format (a JSON tree) and split at heading nodes. Each section is keyed by its heading path, for example `Checkout > Refunds`.
2. **Normalise.** Reduce each section to comparable text with an allow-list of fields: formatting marks, whitespace and generated identifiers are never read.
3. **Hash.** Store a hash of the normalised text for each pinned section.
4. **Match.** Match sections between versions by heading path first, then by content hash. The same hash under a different heading is a rename or move, not a change. A hash match is trusted only for text of at least 20 characters (contract 7.14).
5. **Report.** For each pinned section, one of **five** verdicts: `unchanged`, `changed`, `renamed`, `moved` or `removed`. Only `changed` and `removed` raise a flag.

## Storage

Defined in [`docs/contracts/data-model.md`](contracts/data-model.md) and, for stage 3, section 5 of [`contracts/stage-3-app.md`](contracts/stage-3-app.md), which wins where they differ (its section 19 lists the differences).

| Key | Value | Written by |
|---|---|---|
| `pin:<issueId>` | The baseline: page, pinned version, section paths and hashes, acknowledgement | User actions only: pin, re-pin, acknowledge |
| `check:<issueId>` | What the last check saw: per-section verdict, current hash, version | Checks only: the trigger and Check now |
| `page:<pageId>:<issueId>` | Index entry, so the trigger can find the pins of a page with one prefix listing | Pin and unpin, in the same transaction as `pin:` |

**Why two records per pin.** Plain key-value storage has no conditional write, so a handler and a user acting at the same moment could overwrite each other. Splitting the record by writer removes the two worst cases by construction: a check cannot overwrite a baseline or an acknowledgement, and cannot bring a deleted pin back. `state` and `changedInVersion` are not stored; they are computed when read. A check is used only when its `pinnedAt` matches the pin's, so a check computed against an old baseline is ignored after a re-pin.

Storing hashes instead of page text keeps page content out of app storage. The only page text stored is heading titles inside section paths.

## Platform constraints

| Constraint | Consequence |
|---|---|
| The page-updated event carries page id and version but no body | The handler makes a follow-up REST call |
| Events may take up to 3 minutes to arrive (Atlassian's documented figure) | The UI must not promise instant flags. "Check now" is built, and the panel says when the page is newer than the last check |
| `ignoreSelf` filtering works only for Jira events | The handler checks the event's `selfGenerated` field itself |
| Live docs do not emit `updated:page` | Only regular pages are supported; say so in the UI |
| One app across Jira and Confluence must declare one required product | Jira is required, Confluence optional; install into Jira first |
| Multi-product apps can be listed on the Marketplace only as paid apps | The Marketplace bonus prize is out of scope |
| Delivery guarantees for product events are not documented | Handlers are idempotent: a check is a function of the baseline and one page version, and a repeated or out-of-order event costs no REST call |
| Plain key-value storage has no conditional write | The pin record is split by writer (see [Storage](#storage)) |

## Known limits of the approach

- A section that is both renamed and edited is reported as `removed` (contract 7.1). It flags, but the message is wrong.
- A deleted section whose exact text exists elsewhere is reported as `moved` and does not flag (contract 7.14).
- Pages with no headings are one section, the introduction, so a pin there behaves like "watch the page" minus formatting noise.
- Changed macro parameters and replaced images are not detected (contract 7.8, 7.9).
- The acceptance suite records which cases pass and which do not.
- Pinning is manual unless auto-pin from a single Confluence link is built.

## Verified so far

Run on the team's development site on 15 December 2026 with the day-1 test code (since deleted):

- The app received `avi:confluence:updated:page` with `updateTrigger: edit_page` and `selfGenerated: false`.
- `GET /wiki/api/v2/pages/{id}?version=N&body-format=...` returned distinct bodies for version 1 and version 2 in both `storage` and `atlas_doc_format`.
- The same handler wrote an issue property with `PUT /rest/api/3/issue/{key}/properties/{propertyKey}` (HTTP 201). The stage 3 app no longer writes to Jira.

Verified offline (on fakes, no Atlassian site): the engine passes 12 of 12 acceptance cases, and `test/unit/integration.test.js` runs pin, formatting-only edit (no flag), real edit (right pin flagged), acknowledge and re-pin through the real pin, detection and engine code.

## Not yet verified on a real site

The stage 3 app has **not been deployed, installed or run**. Nothing below is known to work until the team has done the first deploy and the checks in section 18 of [`contracts/stage-3-app.md`](contracts/stage-3-app.md). The first three can each stop the design.

1. Data written to key-value storage from a Jira module is readable in the function run by a Confluence event (one app, two products).
2. `api.asUser().requestConfluence` works inside a Jira issue panel resolver, and `api.asUser().requestJira` inside the Confluence byline resolver.
3. The consent prompt ("Allow access") appears and the panel recovers after it.
4. The bundle builds: `.js` extensions in relative imports, `node:crypto`, `@forge/kvs` on `nodejs24.x`. (The modules do load under plain Node, apart from `@forge/resolver`'s default import, which needs the Forge bundler's interop.)
5. `body.atlas_doc_format.value` arrives as a string, and real pages contain only node types the engine knows (the `adf-inventory` log line, development only, reports this).
6. The real time limit of the trigger function, and whether KVS reads see writes at once.
7. The scope change (`storage:app` added, `write:jira-work` removed) is a major version: deploying needs `forge install --upgrade` in both Jira and Confluence.
8. The UI Kit screens have never been rendered. They cannot be unit-tested, so only their pure helper (`shared/view-model.js`) has tests. The click-through list is in [testing.md](testing.md).
