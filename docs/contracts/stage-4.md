# SpecPin stage 4 contract: judge-ready

> **Status:** proposed by the stage 4 lead on 15 December 2026. Not yet reviewed by the team. Second pass the same day: G1 to G3, G7 to G12, G15, G19 and G21 were checked again against the sources in [19](#19-sources-checked), and the trashed-page restore risk (G2), the exact heading text (6.2) and the trigger test seam (H4) were added.
> **Scope:** one-click sample data, a Rovo agent with one read-only action, the open hardening items from the stage 3 review, and the judge-facing documents.
> **Governs:** stage 4. It builds on [`stage-3-app.md`](stage-3-app.md). Where the two disagree, this document wins for stage 4 and says so at that place.
> **Does not change:** `specpin/src/engine/` and `specpin/test/acceptance/`. Acceptance must stay 12 of 12.

Three builders implement this in parallel and do not talk to each other. An integrator joins the work. So every function, parameter and return shape that crosses a boundary is written out here. If something you need is not here, do not invent it: pick the simplest reading, write a comment that starts with `SPEC-GAP:` and report it.

## Contents

1. [What stage 4 builds](#1-what-stage-4-builds)
2. [Facts this design rests on](#2-facts-this-design-rests-on)
3. [Who owns what](#3-who-owns-what)
4. [New seams](#4-new-seams)
5. [Storage: the sample register](#5-storage-the-sample-register)
6. [The sample page](#6-the-sample-page)
7. [Sample use cases (builder A)](#7-sample-use-cases-builder-a)
8. [Panel state, errors, validation, resolvers (builder A)](#8-panel-state-errors-validation-resolvers-builder-a)
9. [Rovo agent (builder B)](#9-rovo-agent-builder-b)
10. [Hardening](#10-hardening)
11. [Screens (builder C)](#11-screens-builder-c)
12. [Judge-facing documents](#12-judge-facing-documents)
13. [Manifest, scopes, package (integrator)](#13-manifest-scopes-package-integrator)
14. [Tests and the definition of done](#14-tests-and-the-definition-of-done)
15. [Checks the team must run on the first deploy](#15-checks-the-team-must-run-on-the-first-deploy)
16. [Decisions taken by default](#16-decisions-taken-by-default)
17. [Eligibility risk](#17-eligibility-risk)
18. [Unverified](#18-unverified)
19. [Sources checked](#19-sources-checked)

---

## 1. What stage 4 builds

**Why.** Judges install the app on their own site, which may hold no prepared content, and they have minutes. A judge must see SpecPin flag the right issue, and stay quiet on a formatting edit, in under two minutes and without reading documentation.

| No. | Feature | Where |
|---|---|---|
| 1 | **Sample button.** "Try it with a sample page" creates one Confluence page as the user and pins the issue to two of its sections | Empty issue panel |
| 2 | **Guided steps.** Three buttons edit the sample page as the user. After each edit SpecPin runs the same check as "Check now" and shows what it decided | Issue panel, pinned to a sample page |
| 3 | **Rovo agent.** One agent, one read-only action that returns the facts the panel shows | Rovo chat |
| 4 | **Hardening.** Ten open items from the stage 3 review ([10](#10-hardening)) | Several files |
| 5 | **Documents.** Judge guide, demo outline, and the status documents brought up to date | `docs/`, `README.md` |

### 1.1 The judge's two minutes

1. Open any Jira issue. Open the SpecPin panel.
2. Read two sentences that say what a pin does. Click **Try it with a sample page**.
3. The panel shows the pin: page "SpecPin sample: Checkout specification", sections **Refunds** and **Delivery**, both "Unchanged".
4. Click **Make a formatting-only edit**. The page gets a new version. Both sections stay "Unchanged". No flag.
5. Click **Change a requirement**. The page gets a new version. **Refunds** shows "Changed". **Delivery** stays "Unchanged". The issue is flagged.

Steps 4 and 5 are the two halves of the claim. A third button, **Edit a section that is not pinned**, shows the section-level half: an edit elsewhere on the page flags nothing.

**Not a canned demo.** Every result comes from the real path: the page is written to Confluence, read back from Confluence, and compared by the unchanged engine. Nothing about a result is hard-coded. The judge can also edit the sample page by hand in Confluence and click "Check now".

### 1.2 Not in stage 4

The before and after text view. A delete-page feature. A second agent action. `rovo:mcp` and `rovo:skill`. A live byline title. Subscribing to trashed or deleted page events. Production deploy (a team action).

---

## 2. Facts this design rests on

### 2.1 Given by the team as verified on the development site, 15 December 2026

Not re-checked here.

- Key-value data written from the Jira panel is readable in the Confluence event trigger.
- `api.asUser().requestConfluence` works from a Jira panel resolver. `api.asUser().requestJira` works from the Confluence byline resolver.
- The loop works on a real page: an edit outside the pinned sections gives no flag, a text edit inside gives a flag, bold-only and empty-line edits give no flag. Re-pin, Check now and Acknowledge work. Events arrive within seconds.
- The deployed app (version 3.1.0) is eligible for "Runs on Atlassian". A scope change causes a major version upgrade, which is acceptable now.
- `avi:confluence:updated:page` carries `selfGenerated`. The `ignoreSelf` filter does not work for Confluence events, so the handler ignores `selfGenerated` events itself.

### 2.2 Read for this stage

Every row was read on 15 December 2026. Documentation pages were fetched with `curl` and read as text. "Installed" means the files in `specpin/node_modules`.

| No. | Fact | Evidence |
|---|---|---|
| G1 | `POST /wiki/api/v2/pages` creates a page. Scope `write:page:confluence`. Body: `spaceId` (required), `status` (`current` or `draft`), `title`, `parentId`, `body: { representation, value }` with `representation` one of `storage`, `atlas_doc_format`, `wiki` and `value` a **string**. Without `parentId` the space homepage is the parent. Responses: 200 with the page (`id`, `version.number`), 400 invalid request, 404 "the space does not exist", "the user does not have permissions to view the space" or "to create a page in the provided space", 413 over 5 MB | Confluence REST v2 OpenAPI file, <https://dac-static.atlassian.com/cloud/confluence/openapi-v2.v3.json>. Human page: <https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-post> |
| G2 | `PUT /wiki/api/v2/pages/{id}` updates a page. Scope `write:page:confluence`. Body, all required: `id`, `status`, `title`, `body`, `version.number` ("the current version number plus one"). Optional `version.message`. Responses: 200, 400, 404 (not found, or no permission to view or update), 409 (content approvals). **The same call "can be used to restore a 'trashed' or 'deleted' page to 'current' status"**, so SpecPin must never send it for a page it cannot read as current ([7.3](#73-applysamplestepctx-payload-deps) step 4) | Same file |
| G3 | `GET /wiki/api/v2/spaces` lists the spaces the user may view. Scope `read:space:confluence`. Query: `type`, `status`, `limit` (default 25, maximum 250). Each result has `id`, `key`, `name`, `type`, `status`, `authorId`, `spaceOwnerId`, `homepageId`. `type` is one of `global`, `collaboration`, `knowledge_base`, `personal`, `system`, `onboarding`, `xflow_sample_space` | Same file |
| G4 | `DELETE /wiki/api/v2/pages/{id}` needs a third scope, `delete:page:confluence`. It moves the page to the trash | Same file. **Not used**, see D3 |
| G5 | `GET /wiki/api/v2/pages/{id}` has a `status` filter (`current`, `archived`, `trashed`, `deleted`, `historical`, `draft`) with **no documented default**. The response has a `status` field with the same values. So whether a trashed page answers 404 or 200 with `status: "trashed"` is not stated | Same file |
| G6 | Trashed and deleted page events need the extra scope `write:confluence-content`. `selfGenerated` means "whether the event was triggered by the app receiving it". The page does not say whether an edit made with `asUser()` counts | <https://developer.atlassian.com/platform/forge/events-reference/confluence/> |
| G7 | `rovo:agent` properties: `key`, `name` (required, at most 30 characters), `description`, `icon`, `prompt` (required, a string or a resource path), `conversationStarters`, `actions`, `skills` (Preview), `followUpPrompt`. The page names no scope and no `app.rovo` requirement. Atlassian screens agents and may block a deploy | <https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent/> |
| G8 | `action` properties: `key`, `name`, `function` (or `endpoint` with Forge Remote), `actionVerb` (`GET`, `CREATE`, `UPDATE`, `DELETE`, `TRIGGER`), `description`, `inputs`. Each input: `title`, `type` (`string`, `integer`, `number`, `boolean`), `required`, `description`. Data limit 5 MB | <https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/> |
| G9 | An action function is called as `(payload, context)`. `payload` holds the inputs, and in some contexts a `payload.context` object: `cloudId`, `moduleKey`, and `jira: { url, resourceType, issueKey, issueId, issueType, issueTypeId, projectKey, projectId }` or `confluence: { url, resourceType, contentId, spaceKey, spaceId }`. Inputs are filled in by the language model and "your app should never rely on values passed as inputs to perform critical checks like authorization". The function may return "any string or JSON object" | Same page |
| G10 | The second argument of every Forge function has `principal?: { accountId }`, "the Atlassian account ID of the user who interacted with the component" | <https://developer.atlassian.com/platform/forge/function-reference/arguments/> |
| G11 | **`asUser()` inside an action: two official pages disagree.** An official tutorial calls `api.asUser().requestJira(...)` inside an `action` function and says "asUser() runs the request as the person invoking the tool". It also warns that `asUser()` "can fail when invoked remotely" from a third-party client without a consent entry. The fetch reference says of `asUser()`: "This context method is only available in modules that support the UI kit" | <https://developer.atlassian.com/platform/forge/read-jira-issues-with-a-rovo-mcp-tool/>, <https://developer.atlassian.com/platform/forge/apis-reference/fetch-api-product.requestjira/> |
| G12 | The official agent tutorials declare no Rovo-specific scope. Their manifests list only the scopes of the REST calls the action makes | <https://developer.atlassian.com/platform/forge/build-a-jira-issue-analyst-rovo-agent>, <https://developer.atlassian.com/platform/forge/build-a-hello-world-rovo-agent/> |
| G13 | "Starting January 5, 2027, apps that define a `rovo:mcp` module must also define `app.rovo` metadata." The installed manifest schema has no `rovo` property under `app` | <https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/>, `@forge/manifest` 13.10.0 |
| G14 | Runtime limit for `action` modules: 55 seconds. For resolvers: 25 seconds | <https://developer.atlassian.com/platform/forge/limits-invocation/> |
| G15 | An app is eligible for "Runs on Atlassian" when its manifest lists none of: external resource domains (except analytics), remotes, Connect modules, providers, dynamic web triggers, and it uses storage that supports data residency. Rovo modules are **not on that list**. No page read says in words that an app with `rovo:agent` keeps the badge | <https://developer.atlassian.com/platform/forge/runs-on-atlassian-apps/>, <https://developer.atlassian.com/platform/forge/runs-on-atlassian/> |
| G16 | `forge eligibility [-e environment]` reports eligibility of the **deployed** version. `forge deploy` prints it too. It cannot check a manifest that is not deployed | <https://developer.atlassian.com/platform/forge/cli-reference/eligibility/> |
| G17 | `import { rovo } from '@forge/bridge'`. `rovo.isEnabled()` resolves to a boolean. `rovo.open({ type: 'forge', agentName, agentKey, prompt? })` opens the chat with an agent "created in the same app". The installed `@forge/bridge` 7.5.0-next.7 exports both | <https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/rovo/>, `node_modules/@forge/bridge/out/rovo/` |
| G18 | Installed manifest schema limits: agent `name` 30 characters, agent `description` 255, each conversation starter 85, action `description` 255, at most 10 inputs | `@forge/manifest` 13.10.0, `out/schema/manifest-schema.json` |
| G19 | **The manifest in [13.1](#131-manifestyml) passes `forge lint` 16.1.0** with 0 errors, 0 warnings and one approval notice: "This deployment triggers a major version upgrade ... Change due to scope modification". An invented property on `rovo:agent`, and an invalid `actionVerb`, are both rejected | Run on a scratch copy of `specpin/`. The repository was not changed |
| G20 | With an installation link for an app that supports two products, "you must tell your user to install it on both Atlassian apps". The installing user must be a site admin | <https://developer.atlassian.com/platform/forge/distribute-your-apps/> |
| G21 | **The sample page in [6.2](#62-content) behaves as designed with the real engine.** `sectionise` gives six sections, with Refunds at index 2 and Delivery at index 3. For all 24 combinations (`formatting` and `otherSection` true or false, `requirement` 0 to 5, which includes the wrap-around), the Delivery pin is `unchanged`, and the Refunds pin is `changed` exactly when `requirement % 5 !== 0`. 0 mismatches | A scratch script that builds the document from 6.2 and 6.3 and imports `specpin/src/engine/index.js`, run twice on 15 December 2026. Builder A repeats it as a unit test |
| G22 | `SectionMessage` takes `appearance`, `title`, `children`. `Lozenge` appearances include `default`, `success`, `removed`, `moved`, `new`. `List` needs `type: 'ordered' \| 'unordered'` | `node_modules/@atlaskit/forge-react-types/src/components/__generated__/` |

**Hard limits, unchanged.** No `webtrigger`. No `permissions.external`. No remote backend. No `endpoint`. No Custom UI. No HTML elements. No `rovo:mcp`, no `rovo:skill`.

---

## 3. Who owns what

All paths are under `specpin/` unless they start with `docs/` or are `README.md`. **A file has exactly one owner. Do not edit a file you do not own.** If a test in a file you do not own fails, report it. Do not fix it.

### 3.1 Builder A: panel backend and sample data

| Path | State | Contents |
|---|---|---|
| `src/core/sample-doc.js` | New | The sample page as data: [6](#6-the-sample-page) |
| `src/core/sample-store.js` | New | The sample register: [5](#5-storage-the-sample-register) |
| `src/core/confluence-write.js` | New | Pure request builders and response parsers: [4.1](#41-confluence-writes-confluencewriter) |
| `src/core/sample-service.js` | New | `createSample`, `applySampleStep`: [7](#7-sample-use-cases-builder-a) |
| `src/adapters/confluence-writer.js` | New | The only file that writes to Confluence |
| `src/core/pin-service.js` | Changed | `pinTrust`, and `trust` and `sample` in `PanelState`: [8.1](#81-panelstate-additions) |
| `src/core/errors.js` | Changed | New codes: [8.2](#82-new-error-codes) |
| `src/core/validate.js` | Changed | `validateSampleStep`: [8.3](#83-validation) |
| `src/adapters/resolvers.js` | Changed | Two new resolvers and the wider dependencies: [8.4](#84-resolvers) |
| `test/app/sample/` | New | Tests and `fakes.js` |
| `test/app/pins/` | Changed | Tests for the changed files |

### 3.2 Builder B: agent, detection hardening, status documents

| Path | State | Contents |
|---|---|---|
| `src/core/agent-facts.js` | New | [9.2](#92-core-srccoreagent-factsjs) |
| `src/adapters/agent-action.js` | New | [9.3](#93-adapter-srcadaptersagent-actionjs) |
| `src/index.js` | Changed | One more export line |
| `src/adapters/trigger.js` | Changed | [10](#10-hardening) H4 |
| `src/adapters/jira-client.js` | Changed | H5 |
| `src/adapters/confluence-client.js`, `src/core/confluence-page.js` | Changed | H6, H9 |
| `src/core/page-check.js` | Changed | **Only** the word `export` in front of `retriesUsedUp`. Nothing else |
| `test/app/agent/` | New | Tests, and its own `fakes.js` (a fake key-value store that records `set`, `delete` and `transact`, plus fake Confluence and Jira). Do not import builder A's fakes |
| `test/app/detect/` | Changed | Tests for the changed files |
| `docs/contracts/data-model.md`, `docs/architecture.md` | Changed | H7, [12.3](#123-status-documents-builder-b) |
| `README.md`, `docs/submission-checklist.md`, `specpin/README.md` | Changed | [12.3](#123-status-documents-builder-b) |

### 3.3 Builder C: screens and judge documents

| Path | State | Contents |
|---|---|---|
| `src/frontend/shared/view-model.js` | Changed | [11.1](#111-view-modeljs) |
| `src/frontend/panel/index.jsx`, `PinForm.jsx`, `PinnedView.jsx` | Changed | [11.2](#112-panel-screens) to [11.4](#114-pinned-view) |
| `src/frontend/panel/SampleOffer.jsx`, `SampleGuide.jsx`, `AgentButton.jsx` | New | [11.3](#113-empty-panel), [11.5](#115-sample-guide), [11.6](#116-agent-button) |
| `test/app/ui/` | Changed | Tests for `view-model.js` |
| `docs/judge-guide.md`, `docs/demo-outline.md` | New | [12.1](#121-docsjudge-guidemd-builder-c), [12.2](#122-docsdemo-outlinemd-builder-c) |
| `docs/testing.md`, `docs/development.md` | Changed | Click-through additions, first-deploy notes |

`src/frontend/byline/`, `src/frontend/overview/` and `src/frontend/shared/api.js` do not change.

### 3.4 Integrator

`manifest.yml`, `package.json`, `package-lock.json`, the new `test/app/stage4.integration.test.js` ([14.5](#145-integration-test-integrator)), the final gate ([14.6](#146-done-means)), and this document when a `SPEC-GAP` needs a ruling.

### 3.5 Nobody edits

`src/engine/`, `test/acceptance/`, `test/unit/`, `src/core/pin-model.js`, `src/core/pin-store.js`, `src/core/check-model.js`, `src/core/page-summary.js`, `src/core/adf-inventory.js`, `src/core/display.js`, `src/adapters/kvs-storage.js`, `src/frontend/shared/api.js`.

### 3.6 Rules for everyone

All of [`stage-3-app.md` 3.3](stage-3-app.md#33-rules-for-all-three-slices) still holds. In short, and with the stage 4 additions:

- ES modules. Relative imports include the file extension.
- **Nothing in `src/core/` imports `@forge/*`.** Every outside thing arrives as a parameter.
- Logging: every line starts with `[specpin]`. Log ids, version numbers, counts, verdicts, error codes. **Never** a heading, a page title, an issue summary, page text, an account id, or text from an HTTP response.
- A thrown error whose `name` is `NEEDS_AUTHENTICATION_ERR` must reach Forge from a **resolver**, or the "Allow access" prompt never shows. Any `catch` on a resolver path re-throws it. The agent action is the one exception ([9.3](#93-adapter-srcadaptersagent-actionjs)).
- **Stage 4 change to the slice rule.** `src/core/sample-service.js` may import `createPin` and `getPanelState` from `pin-service.js` and `checkIssueNow` from `page-check.js`. All three exist today. Builder B must not change the name, parameters or return shape of `checkIssueNow`.
- Each builder keeps its test fakes in its own folder.
- User-facing text: short plain sentences. No jargon. Say "page", "section", "pin", "check", not "ADF", "hash", "baseline", "verdict".
- Run your own tests with a glob, for example `node --test "test/app/sample/*.test.js"`. The full `SPECPIN_STRICT=1 npm test` is the gate.

---

## 4. New seams

### 4.1 Confluence writes: `ConfluenceWriter`

Separate from `ConfluenceClient`, which stays read-only. **There is no as-app writer.** Every write runs as the user, so Confluence applies that user's permissions.

```js
/**
 * @typedef {{ id: string, type: string, ownerId: string|null }} SpaceInfo
 *   ownerId: spaceOwnerId when it is a string, else authorId when it is a string, else null.
 *
 * @typedef {{ ok: true, spaces: SpaceInfo[] } |
 *           { ok: false, reason: 'rate-limited'|'error', status: number|null }} SpacesResult
 *
 * @typedef {{ ok: true, pageId: string, version: number } |
 *           { ok: false, reason: 'not-allowed'|'invalid'|'conflict'|'rate-limited'|'error',
 *             status: number|null }} WriteResult
 *
 * @typedef {Object} ConfluenceWriter
 * @property {() => Promise<SpacesResult>} listSpaces
 *   The first 100 current spaces the user may view.
 * @property {(input: { spaceId: string, title: string, doc: Object }) => Promise<WriteResult>} createPage
 *   A published page under the space homepage.
 * @property {(input: { pageId: string, title: string, version: number, doc: Object, message: string }) =>
 *            Promise<WriteResult>} updatePage
 *   `version` is the NEW version number: the current one plus one (G2).
 */
```

| HTTP status | `reason` |
|---|---|
| 200 | `ok: true`. A 200 whose body has no string or integer `id`, or no integer `version.number`, is `error` |
| 403, 404 | `not-allowed`. The space or page is missing, or the user may not create or edit there (G1, G2) |
| 400 | `invalid`. For a create this includes a title already used in that space |
| 409 | `conflict` |
| 429 | `rate-limited` |
| anything else | `error` |

Like `getPage`, the writer returns a result for every HTTP status and does **not** catch thrown exceptions.

`src/core/confluence-write.js`, pure and unit-tested:

```js
/** @returns {Object} The JSON body for POST /wiki/api/v2/pages. */
export function createPageBody({ spaceId, title, doc }) {}
//  { spaceId, status: 'current', title, body: { representation: 'atlas_doc_format', value: JSON.stringify(doc) } }

/** @returns {Object} The JSON body for PUT /wiki/api/v2/pages/{id}. */
export function updatePageBody({ pageId, title, version, doc, message }) {}
//  { id: pageId, status: 'current', title,
//    body: { representation: 'atlas_doc_format', value: JSON.stringify(doc) },
//    version: { number: version, message } }

/** @param {number} status  @param {any} json  Parsed body, or null.  @returns {WriteResult} */
export function parseWriteResponse(status, json) {}

/** @param {number} status  @param {any} json  @returns {SpacesResult}  429 is 'rate-limited', other non-200 is 'error'. */
export function parseSpacesResponse(status, json) {}
```

`src/adapters/confluence-writer.js`:

```js
import api, { route } from '@forge/api';
/** Exported so a test can pass a fake requester, as in confluence-client.js. */
export function createConfluenceWriter(requester) {}
/** @returns {ConfluenceWriter} that acts as the current user. Resolvers only. */
export function confluenceWriterAsUser() {}   // createConfluenceWriter(api.asUser())
```

Paths, each its own `route` template:

```js
route`/wiki/api/v2/spaces?status=current&limit=100`   // GET
route`/wiki/api/v2/pages`                             // POST
route`/wiki/api/v2/pages/${pageId}`                   // PUT
```

Send `Accept: application/json`, and `Content-Type: application/json` with a body. Check `pageId` with `isPageId` before building a route; a bad id returns `{ ok: false, reason: 'error', status: null }`. Never put response text into a result or a log.

Fake, in `test/app/sample/fakes.js`: `createFakeSite({ spaces, pages })`. **One object that is both a `ConfluenceClient` and a `ConfluenceWriter` over the same in-memory pages**, so a page that was written can be read back. Members: `getPage`, `listSpaces`, `createPage`, `updatePage`, plus `calls` (array of `{ method, ... }`), `setWriteResult(method, result)` to force the next result of `listSpaces`, `createPage` or `updatePage`, `denySpace(spaceId)` so creates there return `not-allowed`, `trashPage(pageId)` so reads return `not-found`, and `serveStaleOnce(pageId)` so the next `getPage` returns the version before the latest. `createPage` gives ids `'9001'`, `'9002'`, ... and version 1, and returns `invalid` for a title already used in that space. `updatePage` returns `conflict` unless `version` is the stored version plus one.

### 4.2 The sample register: `SampleRepo`

See [5](#5-storage-the-sample-register). Fake: the real `createSampleRepo` over builder A's `createFakeKv()`.

### 4.3 Waiting

```js
/** @typedef {(ms: number) => Promise<void>} Wait */
```

Real: `(ms) => new Promise((resolve) => setTimeout(resolve, ms))`, built in `resolvers.js`. Tests pass `async () => {}` and count the calls.

---

## 5. Storage: the sample register

One new key. The pin keys of stage 3 do not change.

| Key | Value | Written by |
|---|---|---|
| `sample:<pageId>` | `SampleRecord` | `createSample` and `applySampleStep` only |

```json
{
  "schemaVersion": 1,
  "pageId": "98765",
  "spaceId": "65537",
  "createdBy": "<Atlassian account id>",
  "createdAt": "2026-12-16T09:30:00.000Z",
  "variant": { "formatting": false, "otherSection": false, "requirement": 0 },
  "lastWrittenVersion": 1
}
```

- `variant` says which form of the sample page SpecPin wrote last ([6.3](#63-variants)).
- `lastWrittenVersion` is the page version SpecPin's last write produced. If the page is now at another version, somebody edited it outside SpecPin ([7.3](#73-applysamplestepctx-payload-deps)).
- Nothing else is stored. No title, no space name, no page text.

**This record is the proof that SpecPin created a page.** It lives in app storage, which a user cannot write to. A label or a title on the page would not be proof: anyone can add those.

File `src/core/sample-store.js`:

```js
export function sampleKey(pageId) {}          // 'sample:98765'

/**
 * @param {KeyValueStore} kv
 * @returns {SampleRepo}
 *
 * @typedef {Object} SampleRepo
 * @property {(pageId: string) => Promise<SampleRecord|null>} get
 * @property {(accountId: string) => Promise<SampleRecord|null>} findForUser
 *   listByPrefix('sample:', { maxItems: 200 }), keep records whose createdBy is accountId,
 *   return the one with the latest createdAt, or null.
 * @property {(record: SampleRecord) => Promise<void>} save
 * @property {(pageId: string) => Promise<void>} remove
 *   Deletes the register entry. It never deletes a page.
 */
export function createSampleRepo(kv) {}
```

---

## 6. The sample page

File `src/core/sample-doc.js`. Pure: no I/O, no clock, no randomness.

### 6.1 Constants

```js
export const SAMPLE_TITLE = 'SpecPin sample: Checkout specification';
/** The two sections the sample pins, as engine paths. */
export const SAMPLE_PINNED_PATHS = [['Refunds'], ['Delivery']];
/** Step ids, in the order the panel shows them. */
export const SAMPLE_STEPS = ['formatting', 'other-section', 'requirement'];
/** Refund windows, in days. Index 0 is the page as first created. */
export const REFUND_DAYS = [30, 14, 7, 21, 10];
export const INITIAL_VARIANT = { formatting: false, otherSection: false, requirement: 0 };
/** How many spaces createSample tries before giving up. */
export const MAX_SPACE_TRIES = 3;
```

### 6.2 Content

```js
/**
 * @param {{ formatting: boolean, otherSection: boolean, requirement: number }} variant
 * @returns {Object} An ADF document: { version: 1, type: 'doc', content: [...] }
 */
export function buildSampleDoc(variant) {}
```

The blocks, in order. Every heading is level 2, so each section's path has one element. **A heading's text is exactly the word or words in the Text column, with no marks.** The "(pinned)" note in the table is for the reader of this document only. It is not page text: a heading "Refunds (pinned)" would break `findSampleSections`. Use only these node types: `doc`, `panel`, `paragraph`, `text`, `heading`, `bulletList`, `orderedList`, `listItem`, `table`, `tableRow`, `tableHeader`, `tableCell`, and the marks `strong` and `em`. Add no `localId`.

| No. | Block | Text |
|---|---|---|
| 1 | `panel`, `attrs: { panelType: 'info' }`, one paragraph | This is a sample page made by the SpecPin app. You can edit or delete it. |
| 2 | Heading | Overview |
| 3 | Paragraph | This page describes how checkout works in the web shop. It is sample content. |
| 4 | Heading | Refunds (pinned) |
| 5 | Paragraph | Customers can ask for a refund within `<days>` days of delivery. |
| 6 | `bulletList`, three items | The item must be unused. / The customer must show the order number. / Refunds go back to the original payment method. |
| 7 | Heading | Delivery (pinned) |
| 8 | Paragraph | Every order shows one of these delivery options at checkout. |
| 9 | `table`, `attrs: { isNumberColumnEnabled: false, layout: 'default' }`. One header row, three rows. Each cell has `attrs: {}` and one paragraph | Header: Option, Arrives in, Cost. Rows: Standard, 3 to 5 working days, Free over 50 euros / Express, Next working day, 9 euros / Pick-up point, 2 to 4 working days, Free |
| 10 | Heading | Gift cards |
| 11 | Paragraph | A gift card can pay for all or part of an order. |
| 12 | Heading | Open questions |
| 13 | `orderedList`, `attrs: { order: 1 }`, two items | Do we offer refunds on gift cards? / Which countries get express delivery? |

`<days>` is `REFUND_DAYS[variant.requirement % REFUND_DAYS.length]`.

### 6.3 Variants

| Field | When set | What changes in the document | What the engine must say |
|---|---|---|---|
| `formatting: true` | Step `formatting` | Block 5 becomes three text nodes: "Customers can ask for a refund ", then "within `<days>` days" with the mark `strong`, then " of delivery.". An empty paragraph (`content: []`) is added after block 6. The word "Standard" in the table gets the mark `em` | Both pins `unchanged` |
| `otherSection: true` | Step `other-section` | Block 11 becomes: "A gift card can pay for part of an order. The rest is paid by card." | Both pins `unchanged` |
| `requirement: n` | Step `requirement` | `<days>` changes | Refunds `changed` when `<days>` differs from the pinned value. Delivery `unchanged` |

```js
/**
 * The variant after one step. Pure: returns a new object.
 * 'formatting' flips formatting. 'other-section' flips otherSection.
 * 'requirement' sets requirement to (requirement + 1) % REFUND_DAYS.length.
 * @throws {AppError} VALIDATION { field: 'step' } for any other step.
 */
export function nextVariant(variant, step) {}

/** The text stored with the page version (G2), for example 'SpecPin sample: formatting-only edit'. */
export function stepMessage(step) {}
// 'formatting'    -> 'SpecPin sample: formatting-only edit'
// 'other-section' -> 'SpecPin sample: edit to a section that is not pinned'
// 'requirement'   -> 'SpecPin sample: requirement changed'

/**
 * Where the two sample sections are in a sectionised page.
 * @param {Section[]} sections  From the engine's sectionise().
 * @returns {number[]|null}  The `index` of the first section with each path in
 *   SAMPLE_PINNED_PATHS, in that order. null when either is missing.
 */
export function findSampleSections(sections) {}

/** SAMPLE_TITLE + ' (2026-12-16 09:30:00)', from an ISO time, in UTC. Used after a title clash. */
export function sampleTitleWithTime(nowIso) {}

/**
 * Which spaces to try, best first.
 * 1. Spaces with type 'personal' whose ownerId equals accountId.
 * 2. Then spaces with type 'global', 'collaboration' or 'knowledge_base', in the order given.
 * Everything else is left out, including other people's personal spaces.
 * @param {SpaceInfo[]} spaces
 * @param {string} accountId
 * @returns {string[]}  At most MAX_SPACE_TRIES space ids.
 */
export function rankSpaces(spaces, accountId) {}
```

*Limit of `rankSpaces`:* it sees only the first 100 spaces `listSpaces` returns. On a site with more spaces the user's personal space may be missed, and a shared space is used. A judge's test site is small. A real site is not the target of sample data.

*Why every click changes the page:* each step flips a flag or moves to the next refund window, so two clicks in a row never write the same body.

*Why five refund windows and not two:* with two, a second click on "Change a requirement" would put the pinned text back and clear the flag. That is correct behaviour, but it confuses a first-time viewer. With five, the pinned value returns only on the fifth click.

*Why the content is fixed here:* the screens name "Refunds", "Delivery" and "Gift cards". Builder C writes those words without seeing builder A's code.

---

## 7. Sample use cases (builder A)

File `src/core/sample-service.js`.

```js
/**
 * @typedef {PinDeps & { sampleRepo: SampleRepo, writer: ConfluenceWriter, wait: Wait,
 *                       log: (line: string) => void }} SampleDeps
 */
export async function createSample(ctx, deps) {}                 // -> PanelState
export async function applySampleStep(ctx, payload, deps) {}     // -> PanelState
```

`ctx` is the `IssueContext` from `readIssueContext`. `payload` is what `validateSampleStep` returned.

### 7.1 `SampleResult`

Both functions return the `PanelState` of [8.1](#81-panelstate-additions) with `sample.lastResult` filled in:

```js
/**
 * @typedef {Object} SampleResult
 * @property {'created'|'reused'|'formatting'|'other-section'|'requirement'} action
 * @property {number} pageVersion
 *   'created' and 'reused': the version that was pinned. A step: the version the edit produced.
 * @property {boolean} checkedDirectly
 *   true when SpecPin ran its own check right after the edit. false for 'created' and 'reused'.
 * @property {'checked'|'page-behind'|'failed'|null} check
 *   'checked': a result for pageVersion is stored. 'page-behind': Confluence still served an
 *   older version. 'failed': the check could not run. null for 'created' and 'reused'.
 * @property {number} flagged   Pinned sections that are flagged and not acknowledged, after the action.
 * @property {number} pinned    Pinned sections in total.
 */
```

It holds numbers and codes only. The words are in `view-model.js` ([11.1](#111-view-modeljs)).

### 7.2 `createSample(ctx, deps)`

1. `jira.canEditIssue(ctx.issueId)` false: `FORBIDDEN`. **This comes first, so a viewer cannot create a page.**
2. `pinRepo.getView(ctx.issueId)` is not null: `SAMPLE_PIN_EXISTS`. A sample never replaces a real pin.
3. **Reuse.** `record = sampleRepo.findForUser(ctx.accountId)`. If there is one, `confluence.getPage(record.pageId)`:
   - `ok`, and `findSampleSections(sectionise(page.doc))` is not null: go to step 6 with `action = 'reused'`. The page is not edited.
   - `ok` but the sections are missing, or `not-found`, or `bad-body`: `sampleRepo.remove(record.pageId)` and go to step 4. *Reason:* the user deleted the page or turned it into something else. SpecPin lets go of it and will not edit it again.
   - `rate-limited`: `RATE_LIMITED`. `error`: `UPSTREAM`.
4. **Find a space.** `writer.listSpaces()` inside `try`. A throw that is not the consent error, or `reason: 'error'`: `SAMPLE_NO_CONFLUENCE`. `rate-limited`: `RATE_LIMITED`. Then `ids = rankSpaces(spaces, ctx.accountId)`. Empty: `SAMPLE_NO_SPACE`.
5. **Create.** For each id in `ids`: `writer.createPage({ spaceId, title: SAMPLE_TITLE, doc: buildSampleDoc(INITIAL_VARIANT) })`.
   - `invalid`: try once more in the same space with `title: sampleTitleWithTime(nowIso)`. Still not `ok`: `SAMPLE_CREATE_FAILED`.
   - `not-allowed`: try the next id.
   - `rate-limited`: `RATE_LIMITED`. `conflict` or `error`: `SAMPLE_CREATE_FAILED`.
   - `ok`: **save the register record at once**, before anything else: `sampleRepo.save({ schemaVersion: 1, pageId, spaceId, createdBy: ctx.accountId, createdAt: nowIso, variant: INITIAL_VARIANT, lastWrittenVersion: version })`. Then read the page back: `confluence.getPage(pageId)`, up to three tries with `deps.wait(700)` between them while the answer is `not-found`. Not `ok` after that: the mapped page error. `action = 'created'`.
   - No id worked: `SAMPLE_NO_SPACE`.
6. **Pin through the normal path.** `indexes = findSampleSections(sectionise(page.doc))`. Null here: `SAMPLE_CREATE_FAILED`. Then `panel = await createPin(ctx, { pageId: page.id, pageVersion: page.version, sectionIndexes: indexes }, deps)`. This is the same function the pin form calls.
7. Return `panel` with `sample.lastResult = { action, pageVersion: page.version, checkedDirectly: false, check: null, flagged: 0, pinned: indexes.length }`.

**Repeated clicks.** The second click finds the record and reuses the page. One user gets one sample page, however many issues they try it on. An error after the page exists (for example in step 6) leaves the record in place, so the next click reuses that page.

**What can still go wrong, and why it is accepted.** Two `createSample` calls from the same user at the same moment can both create a page. The panel disables the button while a call runs, and the later record wins for reuse. If the register write in step 5 fails, the page exists but SpecPin has no record of it, so SpecPin will never edit it. Both leave one extra page that the user can delete.

**Cost.** About eight REST calls on the create path. The resolver limit is 25 seconds (G14).

### 7.3 `applySampleStep(ctx, payload, deps)`

`payload` is `{ step: 'formatting'|'other-section'|'requirement', overwrite: boolean }`.

1. `view = pinRepo.getView(ctx.issueId)`. None: `NO_PIN`.
2. `jira.canEditIssue` false: `FORBIDDEN`.
3. `record = sampleRepo.get(view.pageId)`. None: **`SAMPLE_NOT_SAMPLE`. Make no Confluence call.** This is the line that keeps SpecPin from editing a page it did not create.
4. `confluence.getPage(view.pageId, { withBody: false })`. Not `ok`: the mapped page error. **No update is sent.** *Reason:* the update call can restore a trashed page (G2). After H9, a trashed or deleted page reads as `not-found` here, so a user who trashed the sample page never sees it come back.
5. `page.version !== record.lastWrittenVersion` and `payload.overwrite` is false: `SAMPLE_EDITED`. *Reason:* somebody edited the page by hand. The step replaces the whole body, so the user confirms first.
6. `variant = nextVariant(record.variant, payload.step)`. `writer.updatePage({ pageId, title: page.title, version: page.version + 1, doc: buildSampleDoc(variant), message: stepMessage(payload.step) })`.
   - `conflict`: `SAMPLE_CONFLICT`. `not-allowed` or `invalid`: `SAMPLE_EDIT_REFUSED`. `rate-limited`: `RATE_LIMITED`. `error`: `UPSTREAM`.
7. `sampleRepo.save({ ...record, variant, lastWrittenVersion: newVersion })` inside `try`. A throw: log `[specpin] sample-register-error {"pageId":"..."}` and go on. The edit is already published, and the user must see its result.
8. **Check directly.** Up to three tries: `result = await checkIssueNow(ctx.issueId, { pinRepo, confluence, clock, log })`.
   - `result.version` is a number and at least `newVersion`, with outcome `checked` or `up-to-date`: `check = 'checked'`. Stop. (`up-to-date` means the page event got there first.)
   - Outcome `checked` or `up-to-date` with a lower version: Confluence served an older page. `deps.wait(700)` and try again. After the third try: `check = 'page-behind'`.
   - Any other outcome: `check = 'failed'`. Stop.
9. `panel = await getPanelState(ctx, deps)`. Return it with `sample.lastResult = { action: payload.step, pageVersion: newVersion, checkedDirectly: true, check, flagged, pinned }`, where `flagged` counts sections of `panel.pin` with `flagged && !acknowledged`.

A failed check in step 8 is **not** an error. The edit happened. The panel says so and offers "Check now".

**The page event is not needed.** If the edit's event arrives with `selfGenerated: true`, the handler ignores it. If it arrives with `false`, the handler finds the version already checked and makes no REST call. Both end in the same stored result. Other issues pinned to the same sample page are not checked by this step. Their panels say the page is newer than the last check and offer "Check now".

### 7.4 The rule: SpecPin edits only sample pages it created

| Layer | What enforces it |
|---|---|
| Who may be edited | `updatePage` is called from one place: `applySampleStep` step 6, after step 3 found a `sample:<pageId>` record |
| Where records come from | A record is written only in `createSample` step 5, with the page id from Confluence's own create response |
| What the browser can send | No page id. The page comes from the issue in the trusted context, then that issue's pin |
| Whose permissions | Every write runs `asUser()`. Confluence refuses a user who may not edit the page |
| Deleting | SpecPin has no delete call and no delete scope. It never deletes a page |
| Trashed pages | Step 4 reads the page first. A trashed or deleted page is `not-found` (H9), so no update is sent and the page is not restored (G2) |
| Who may run a step | Anyone who can edit the issue and, in Confluence, the page. Not only the person who made the sample. Confluence's own permission check is the guard |
| Test | [14.1](#141-builder-a-testappsample-and-testapppins): with a pin on a page that has no record, `applySampleStep` throws `SAMPLE_NOT_SAMPLE` and the fake site saw no call |

### 7.5 How a sample is labelled and removed

- **Labelled.** The title starts "SpecPin sample:". The first block on the page says it is a sample. The panel shows a "Sample" lozenge beside the page link.
- **Unpin.** "Remove pin" works as for any pin. The page and its register record stay, so the next "Try it with a sample page" reuses the same page.
- **Delete.** The user deletes the page in Confluence. The panel gives the link. On the next "Try it" click SpecPin finds the page gone, drops the record and creates a fresh page.

---

## 8. Panel state, errors, validation, resolvers (builder A)

### 8.1 `PanelState` additions

Everything in [`stage-3-app.md` 8.5](stage-3-app.md#85-panelstate-and-sectionlist) stays. Two fields are added.

```js
/**
 * @typedef {'verified'|'page-gone'|'page-unknown'|'rules-changed'|'check-failed'|'page-newer'} PinTrust
 *
 * PanelPin gains:
 * @property {PinTrust} trust
 *   Whether the results below can be shown as current. Only 'verified' may be shown in green.
 *
 * PanelState gains:
 * @property {PanelSample|null} sample
 *   Not null exactly when there is a pin and its page has a sample register record.
 *
 * @typedef {Object} PanelSample
 * @property {string[]} steps               SAMPLE_STEPS.
 * @property {SampleResult|null} lastResult Filled only by createSample and sampleStep. Otherwise null.
 */

/**
 * The first rule that matches:
 * 1. page.access === 'none'                              -> 'page-gone'
 * 2. page.access === 'unknown'                           -> 'page-unknown'
 * 3. view.needsRepin                                     -> 'rules-changed'
 * 4. view.lastError !== null                             -> 'check-failed'
 * 5. page.currentVersion > view.lastCheckedVersion       -> 'page-newer'
 * 6. otherwise                                           -> 'verified'
 * @param {PinView} view
 * @param {PanelPage} page
 * @returns {PinTrust}
 */
export function pinTrust(view, page) {}
```

`PinDeps` gains an optional `sampleRepo`. In `getPanelState`, when there is a pin and `deps.sampleRepo` exists: `record = await deps.sampleRepo.get(view.pageId)` inside `try`. A record gives `sample: { steps: SAMPLE_STEPS, lastResult: null }`. No record, no `sampleRepo`, or a throw gives `sample: null`. With no pin, `sample` is `null`.

*Why `trust` is computed on the server:* the panel and the agent must agree on when "unchanged" may be said. One function, two readers.

*What a user without page access learns from `sample`:* that the page is a SpecPin sample. That is not page content.

### 8.2 New error codes

Added to `ERROR_MESSAGES`. Existing codes and messages do not change.

| Code | Message | Raised when |
|---|---|---|
| `SAMPLE_PIN_EXISTS` | "This issue already has a pin. Remove the pin first if you want to try the sample page." | [7.2](#72-createsamplectx-deps) step 2 |
| `SAMPLE_NO_CONFLUENCE` | "SpecPin could not reach Confluence. Check that this site has Confluence and that SpecPin is installed in Confluence too." | 7.2 step 4 |
| `SAMPLE_NO_SPACE` | "SpecPin found no Confluence space where you can add a page. Create a space in Confluence, then try again." | 7.2 steps 4 and 5 |
| `SAMPLE_CREATE_FAILED` | "Confluence did not accept the sample page. Try again, or pin a page of your own." | 7.2 steps 5 and 6 |
| `SAMPLE_NOT_SAMPLE` | "This issue is not pinned to a SpecPin sample page. SpecPin only edits sample pages that it created." | [7.3](#73-applysamplestepctx-payload-deps) step 3 |
| `SAMPLE_EDITED` | "The sample page was edited outside SpecPin. This step replaces the page content." | 7.3 step 5 |
| `SAMPLE_CONFLICT` | "The sample page was edited at the same moment. Try again." | 7.3 step 6 |
| `SAMPLE_EDIT_REFUSED` | "Confluence did not accept the edit. You may not have permission to edit the sample page." | 7.3 step 6 |

### 8.3 Validation

```js
/** @returns {{ step: string, overwrite: boolean }}  @throws {AppError} VALIDATION */
export function validateSampleStep(payload) {}
```

Exactly the keys `step` and `overwrite`. `step` is one of `SAMPLE_STEPS` (`field: 'step'`). `overwrite` is a boolean (`field: 'overwrite'`). `createSample` takes no payload: `validateEmpty`.

### 8.4 Resolvers

| Name | Module | Payload | `data` on success | Core function |
|---|---|---|---|---|
| `createSample` | Issue panel | `{}` | `PanelState` | `createSample` |
| `sampleStep` | Issue panel | `{ step, overwrite }` | `PanelState` | `applySampleStep` |

Both use the `define` wrapper and `readIssueContext`. `pinDeps()` becomes:

```js
function pinDeps() {
  const kv = createKvsStorage();
  return {
    pinRepo: createPinRepo(kv),
    sampleRepo: createSampleRepo(kv),
    confluence: confluenceAsUser(),
    jira: jiraAsUser(),
    writer: confluenceWriterAsUser(),
    clock: { now: () => new Date() },
    wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    log: (line) => console.log(line),
  };
}
```

So all nine existing resolvers that return a `PanelState` now return `trust` and `sample` too, with no other change.

---

## 9. Rovo agent (builder B)

### 9.1 Design

- **One agent, one action, `actionVerb: GET`.** The action answers: "which page and sections is this issue pinned to, and did they change?" The second question in the brief, "which issues are affected by this page", is not built. The Confluence byline already answers it (D8).
- **The action returns the facts the panel shows.** It calls the same `getPanelState`, with the same as-user clients. So the privacy rule is the panel's rule: no page title and no heading for a user who cannot view the page.
- **It never writes.** It does not run a check. It reads two storage keys and makes three REST calls.
- **It fails closed.** `asUser()` inside an action is shown in one official tutorial and ruled out by another official page (G11). So the action uses `asUser()` and, when a call throws or cannot answer, returns `unavailable` and no facts. It never falls back to `asApp()`.
- **The issue input is not trusted** (G9). Whatever the model passes, Jira is asked as the user whether that issue is visible. A wrong or invented key ends in `issue-not-visible`.
- **The comparison stays in code.** The agent's prompt tells it to report results and never to decide one ([13.1](#131-manifestyml)).

### 9.2 Core: `src/core/agent-facts.js`

Pure, except that `getAgentFacts` awaits its two injected functions.

```js
/**
 * @typedef {Object} AgentFacts
 * @property {'pinned'|'not-pinned'|'need-issue'|'issue-not-visible'|'unavailable'} status
 * @property {string} summary        One or two plain sentences built by this file.
 * @property {string[]} cautions     Sentences the agent must repeat. [] when there are none.
 * @property {string|null} issueKey
 * @property {AgentPage|null} page   null unless status is 'pinned'.
 * @property {AgentPin|null} pin     null unless status is 'pinned'.
 *
 * @typedef {Object} AgentPage
 * @property {string} id
 * @property {boolean} userCanView          page.access === 'ok'
 * @property {string|null} title            null unless userCanView.
 * @property {string|null} url              null unless userCanView.
 * @property {number|null} currentVersion   null unless userCanView.
 *
 * @typedef {Object} AgentPin
 * @property {'unchanged'|'changed'|'acknowledged'|'not-confirmed'} overall
 * @property {boolean} resultIsCurrent      trust === 'verified'
 * @property {number} pinnedVersion
 * @property {number} lastCheckedVersion
 * @property {number|null} changedInVersion
 * @property {boolean} sectionNamesHidden   PanelPin.titlesRedacted
 * @property {AgentSection[]} sections
 *
 * @typedef {Object} AgentSection
 * @property {string} name                  PanelSection.label
 * @property {'unchanged'|'changed'|'removed'|'renamed'|'moved'} result
 * @property {boolean} acknowledged
 * @property {number} sinceVersion
 * @property {string|null} note             'Renamed to X', 'Moved to X', 'Renamed', 'Moved', or null.
 */

/**
 * Which issue the user means. Prefer a well-formed input, else the issue being viewed.
 * @param {any} payload  The action payload, as received.
 * @returns {{ issueRef: string|null }}
 */
export function readAgentRequest(payload) {}

/**
 * @param {{ issueRef: string|null }} request
 * @param {{ jira: JiraClient,
 *           getPanelState: (issue: { issueId: string, issueKey: string }) => Promise<PanelState> }} deps
 * @returns {Promise<AgentFacts>}  Never throws.
 */
export async function getAgentFacts(request, deps) {}

/** @param {PanelState} panel  @returns {AgentFacts}  status 'pinned' or 'not-pinned'. Pure. */
export function toAgentFacts(panel) {}

/** @param {'need-issue'|'issue-not-visible'|'unavailable'} status  @returns {AgentFacts} */
export function agentFailure(status) {}
```

**`readAgentRequest`**

1. If `payload.issueKey` is a string that, trimmed, matches `^[A-Za-z][A-Za-z0-9_]*-[0-9]+$` and is at most 255 characters: that is `issueRef`.
2. Otherwise, if `payload.context.jira.issueKey` or `payload.context.jira.issueId` gives a string, after `String(...)`, that matches the key rule or `^[1-9][0-9]{0,18}$`: that is `issueRef`. Try the key first. *Reason:* the documentation's own example shows these as numbers (G9), so convert and check.
3. Otherwise `issueRef` is `null`.

**`getAgentFacts`**, whole body inside one `try`; any throw gives `agentFailure('unavailable')`:

1. `issueRef` is null: `agentFailure('need-issue')`.
2. `visible = await deps.jira.getVisibleIssues([issueRef])`. Not `available`: `unavailable`. No issue returned: `issue-not-visible`. *Reason:* the bulk fetch runs as the user and returns only issues the user may view ([`stage-3-app.md` F14](stage-3-app.md#2-platform-facts-this-design-rests-on)).
3. `panel = await deps.getPanelState({ issueId: issue.id, issueKey: issue.key })`.
4. Return `toAgentFacts(panel)`.

**`toAgentFacts`**

- `panel.pin === null`: `status: 'not-pinned'`, `summary`: "`<KEY>` is not pinned to a Confluence page in SpecPin."
- Otherwise `status: 'pinned'`. `overall`: `changed` and `acknowledged` are copied from `pin.state`. State `current` gives `unchanged` when `pin.trust === 'verified'`, else `not-confirmed`. **A missing or unknown `trust` counts as not verified.**
- `sections` and `page` are copied field by field as listed above. **No hash, no account id, no time stamp** goes into the result.
- `note`: from `PanelSection.note`. `{ kind: 'renamed', to: 'X' }` gives "Renamed to X". With `to: null`: "Renamed". The same for `moved`.

`summary` for `pinned`, with `<page>` the title when `userCanView`, else "Confluence page `<id>`":

| `overall` | Sentence |
|---|---|
| `unchanged` | "`<KEY>` is pinned to `<page>`. SpecPin checked version `<lastCheckedVersion>` and found no change in the `<n>` pinned sections." |
| `changed` | "`<KEY>` is pinned to `<page>`. SpecPin found that `<k>` of `<n>` pinned sections changed, first in version `<changedInVersion>`. Nobody has acknowledged it." |
| `acknowledged` | "`<KEY>` is pinned to `<page>`. `<k>` of `<n>` pinned sections changed, and someone has acknowledged the change." |
| `not-confirmed` | "`<KEY>` is pinned to `<page>`. SpecPin cannot confirm the current state of the pinned sections." |

`cautions`, one sentence by `trust`. `verified` gives `[]`.

| `trust` | Sentence |
|---|---|
| `page-gone` | "The page was not found, or this user cannot view it. It may have been deleted or restricted. The results are from the last check, and section names are hidden." |
| `page-unknown` | "SpecPin could not reach Confluence just now. The results are from the last check, and section names are hidden." |
| `rules-changed` | "SpecPin's comparison rules were updated after this pin was made. The pin is not checked until someone re-pins it." |
| `check-failed` | "SpecPin's last check of this page did not finish. The results may be out of date." |
| `page-newer` | "The page is at version `<currentVersion>`, and SpecPin last checked version `<lastCheckedVersion>`. The results may be out of date. Check now in the SpecPin panel updates them." |
| missing or unknown | The `page-unknown` sentence |

`summary` for the failures:

| `status` | Sentence |
|---|---|
| `need-issue` | "No Jira issue was given. Ask the user for an issue key, or to open the issue first." |
| `issue-not-visible` | "That issue was not found, or this user may not view it. SpecPin gives no details." |
| `unavailable` | "SpecPin could not read this as the current user. Ask the user to open the SpecPin panel on the issue, allow access if asked, and try again." |

### 9.3 Adapter: `src/adapters/agent-action.js`

```js
import { getAgentFacts, readAgentRequest, agentFailure } from '../core/agent-facts.js';
import { getPanelState } from '../core/pin-service.js';
import { createPinRepo } from '../core/pin-store.js';
import { createKvsStorage } from './kvs-storage.js';
import { confluenceAsUser } from './confluence-client.js';
import { jiraAsUser } from './jira-client.js';

/**
 * Forge calls this when the Rovo agent uses the get-pin-status action (G9).
 * Read-only: it builds no writer and calls nothing that saves.
 * @param {Object} payload  The action inputs, and sometimes payload.context.
 * @param {Object} context  Forge function context. context.principal.accountId is the user (G10).
 * @returns {Promise<AgentFacts>}
 */
export async function agentPinStatus(payload, context) {
  try {
    const pinDeps = {
      pinRepo: createPinRepo(createKvsStorage()),
      confluence: confluenceAsUser(),
      jira: jiraAsUser(),
      clock: { now: () => new Date() },
    };
    // getPanelState does not read accountId. It is passed so the context has its usual shape.
    const accountId = context?.principal?.accountId ?? '';
    return await getAgentFacts(readAgentRequest(payload), {
      jira: pinDeps.jira,
      getPanelState: (issue) => getPanelState({ accountId, ...issue }, pinDeps),
    });
  } catch (error) {
    // Here the consent error is NOT re-thrown: what Rovo does with it is not documented.
    console.error('[specpin] agent-action-error', JSON.stringify({ name: safeName(error) }));
    return agentFailure('unavailable');
  }
}
```

`safeName` returns `error.name` when it matches `^[A-Za-z0-9_]{1,40}$`, else `'Error'`. Never log `payload`, `context` or the result: they hold an account id, and the result holds section names.

No `sampleRepo` is passed, so `panel.sample` is `null` here. The agent does not need it.

`src/index.js` gains one line: `export { agentPinStatus } from './adapters/agent-action.js';`

---

## 10. Hardening

All ten come from the stage 3 review.

| No. | Problem | Owner | Exact change |
|---|---|---|---|
| H1 | The pin form does not say what a pin does. A viewer without edit permission can load sections before learning they cannot pin | C | [11.3](#113-empty-panel): two sentences at the top. When `canEdit` is false, the form is not shown at all |
| H2 | The `STALE_VIEW` message is never seen: the reload shows the spinner, which unmounts the view that holds the message | C | [11.2](#112-panel-screens): reload in place, without the spinner |
| H3 | Messages that do not match the state: "choose Acknowledge or Re-pin" when both buttons are hidden; "deleted or restricted" when Confluence simply did not answer | C | [11.1](#111-view-modeljs): `visibleActions`, `stateBanner(pin, page, canEdit)`, `pageAccessText` |
| H4 | `trigger.js`: the set-up calls run outside any `try`, so a throw there has undefined retry behaviour | B | Below |
| H5 | `jira-client.js` `canEditIssue`: a thrown error escapes instead of answering `false` | B | Below |
| H6 | Dead code in `confluence-client.js`: the two `version` routes | B | Below |
| H7 | `data-model.md` says nothing is built and describes one record | B | [12.3](#123-status-documents-builder-b) |
| H8 | `package.json` has the template name and version | Integrator | [13.3](#133-packagejson) |
| H9 | A trashed or deleted page sends no event SpecPin receives. The panel must never show green for a page that can no longer be read | A, B, C | Below |
| H10 | The section rows show a green "Unchanged" even when the banner above them warns | C | [11.1](#111-view-modeljs): `verdictLozenge(section, trust)` |

### H4: `src/adapters/trigger.js`

The whole body goes inside one `try`. `getAppContext()` gets its own `try`, because its two values are optional. The body is a small exported function with its two collaborators passed in, so a test can make set-up throw without Forge.

```js
/**
 * The trigger body. Never throws.
 * @param {Object} event
 * @param {{ buildDeps: () => CheckDeps, handle: (event, deps) => Promise<TriggerSummary>,
 *           log?: (line: string) => void }} parts
 * @returns {Promise<InvocationError|undefined>}
 */
export async function runTrigger(event, { buildDeps, handle, log = (line) => console.error(line) }) {
  try {
    const summary = await handle(event, buildDeps());
    return summary.outcome === 'retry' ? retryRequest(summary.retryAfterSeconds, summary.pageId) : undefined;
  } catch (error) {
    log(`[specpin] trigger-error ${JSON.stringify({ name: safeName(error) })}`);
    // Ask for another try while the platform still has one (stage-3-app.md F11). Otherwise stop.
    return retriesUsedUp(event) ? undefined : retryRequest(60, null);
  }
}

/** Forge calls this for every avi:confluence:updated:page event. The manifest name does not change. */
export function onPageUpdated(event) {
  return runTrigger(event, { buildDeps, handle: handlePageUpdated });
}
```

- `buildDeps()` builds what the function builds today. It calls `getAppContext()` inside its own `try`. If that throws, `remainingMs` and `devDiagnostics` are left out. Both are optional in `CheckDeps`.
- `retryRequest(seconds, pageId)` returns `new InvocationError({ retryAfter: seconds ?? 60, retryReason: InvocationErrorCode.FUNCTION_RETRY_REQUEST, retryData: { pageId } })`.
- `retriesUsedUp` is the existing function in `page-check.js`, now exported. Its body does not change.
- `safeName` is the same rule as in [9.3](#93-adapter-srcadaptersagent-actionjs): `error.name` when it matches `^[A-Za-z0-9_]{1,40}$`, else `'Error'`.
- **The function never throws.** Test through `runTrigger`: a `buildDeps` that throws gives an `InvocationError` (check with `instanceof`, imported from `@forge/events`); the same with `event.retryContext.retryCount` 4 gives `undefined`; a `handle` that returns `{ outcome: 'retry', retryAfterSeconds: 30, pageId: '1' }` gives an `InvocationError`; `{ outcome: 'checked' }` gives `undefined`; the `log` line holds only the error name. `handlePageUpdated` itself never throws, so do not try to make it throw. The adapter tests already import adapter files with a fake requester and no network, so importing `trigger.js` in a test is fine.

*Why retry and not drop:* a throw in set-up is most likely a platform hiccup. A dropped event is a missed change until the next edit. The platform stops at four retries.

### H5: `src/adapters/jira-client.js`

`canEditIssue` wraps its request and its `response.json()` in `try`. On a throw: re-throw when `error.name === 'NEEDS_AUTHENTICATION_ERR'`, otherwise return `false`.

*Why the consent error must pass:* on an issue with no pin, `canEditIssue` is the only as-user call the panel makes. Swallowing it would show "you cannot edit" and never ask the user to allow access.

`getVisibleIssues` gets the same treatment: a throw other than the consent error gives `{ available: false, issues: [] }`.

### H6: `src/adapters/confluence-client.js`

Nothing in `src/` passes `version` to `getPage`. Remove the option and its two routes. The seam becomes:

```js
/** @property {(pageId: string, options?: { withBody?: boolean }) => Promise<PageResult>} getPage */
```

Two routes remain: with and without `body-format=atlas_doc_format`. Update `test/app/detect/adapters.test.js`. The test fakes may keep accepting `version`; it is harmless. If the before and after view is built later, the route comes back with it.

### H9: a page that can no longer be read

**The limit, stated plainly.** SpecPin subscribes to `updated:page` only. Trashing or deleting a page sends events that need the extra scope `write:confluence-content` (G6). The team has not approved it. **Do not add it.** So when a pinned page is trashed or deleted, nothing tells SpecPin, and the stored result stays as it was.

What stage 4 does about it:

| Part | Owner | Change |
|---|---|---|
| Reading | B | `parsePageResponse`: when `json.status` is `'trashed'` or `'deleted'`, return `{ ok: false, reason: 'not-found' }`. `getPage` passes that reason on with `status: 200`. *Reason:* the API does not say whether a trashed page answers 404 or 200 (G5). This covers both. `historical`, `archived` and `draft` are not treated as gone |
| State | A | `trust` is `page-gone` when the as-user read says `not-found` ([8.1](#81-panelstate-additions)) |
| Panel | C | With any `trust` other than `verified`: the banner is a warning, never green, and no row shows a green "Unchanged" (H10) |
| Agent | B | `overall` is `not-confirmed` and the caution is given ([9.2](#92-core-srccoreagent-factsjs)) |
| Documents | B, C | The limit is in `data-model.md`, `architecture.md` and the judge guide |

Still not covered, and said so in the documents: the overview page lists flagged issues only, so an unflagged pin on a trashed page shows nowhere until someone opens that issue. The byline cannot help, because the page is gone.

---

## 11. Screens (builder C)

UI Kit only: components from `@forge/react`, hooks from `react`. Every decision and every sentence lives in `view-model.js`, so it is tested. The `.jsx` files only draw.

### 11.1 `view-model.js`

Changed signatures:

```js
/** @param {PanelSection} section  @param {PinTrust} [trust]  Missing trust counts as not verified. */
export function verdictLozenge(section, trust) {}

/** @param {PanelPin} pin  @param {PanelPage} page  @param {boolean} canEdit */
export function stateBanner(pin, page, canEdit) {}
```

New:

```js
/** The two sentences at the top of the empty panel. */
export const PIN_INTRO = [
  'A pin records which sections of a Confluence page this issue depends on.',
  'SpecPin flags the issue only when the meaning of a pinned section changes, not for formatting or for edits elsewhere on the page.',
];

/** Must match manifest.yml. The integration test checks it. */
export const AGENT = { key: 'specpin-agent', name: 'SpecPin', prompt: 'Has the spec for this issue changed?' };

/** Which buttons the pinned view shows. One place, so texts and buttons cannot disagree. */
export function visibleActions(panel) {}
// -> { acknowledge, repin, checkNow, changePage, remove, reload }  all booleans

/** Text under the page line when the page cannot be read. null when access is 'ok'. */
export function pageAccessText(page) {}

/** true when the sample offer may be shown: panel.canEdit && panel.pin === null. */
export function canOfferSample(panel) {}

/** @returns {{ label: string, expect: string }|null}  null for an unknown step id. */
export function sampleStepText(stepId) {}

/** @returns {{ appearance: 'success'|'warning'|'information', text: string }|null} */
export function sampleResultText(result) {}

/**
 * What the sample guide shows. null when panel.sample is null.
 * @returns {{ canRun: boolean, blockedText: string|null,
 *             steps: Array<{ id: string, label: string, expect: string }> }|null}
 */
export function sampleGuide(panel) {}
```

`isUnverified` is removed. `stateBanner` and `verdictLozenge` use `pin.trust`.

**`visibleActions(panel)`**, with `ok = panel.page.access === 'ok'`:

| Button | Shown when |
|---|---|
| `acknowledge` | `pin.state === 'changed'`, `canEdit`, `ok` |
| `repin` | `canEdit`, `ok` |
| `checkNow` | `ok` |
| `changePage` | `canEdit` |
| `remove` | `canEdit` |
| `reload` | `page.access === 'unknown'` |

**`verdictLozenge(section, trust)`.** As in stage 3, with one new row first: verdict `unchanged` and `trust !== 'verified'` gives `{ text: 'Unchanged at last check', appearance: 'default', isBold: false }`.

**`stateBanner(pin, page, canEdit)`**

| `pin.state` | Condition | `appearance` | `title` | `text` |
|---|---|---|---|---|
| `changed` | `visibleActions.acknowledge` | `error` | A pinned section changed | Read the page, then choose Acknowledge or Re-pin to current version. |
| `changed` | page `ok`, not `canEdit` | `error` | A pinned section changed | Read the page. Someone who can edit this issue can acknowledge the change or re-pin. |
| `changed` | page `none` | `error` | A pinned section changed | You cannot view the page, so you cannot acknowledge or re-pin here. |
| `changed` | page `unknown` | `error` | A pinned section changed | SpecPin could not reach Confluence just now. Reload to see what you can do. |
| `acknowledged` | any | `information` | Change acknowledged | SpecPin will flag this issue again if a pinned section changes again. |
| `current` | `trust` `verified` | `success` | Pinned sections are unchanged | SpecPin will flag this issue if the meaning of a pinned section changes. |
| `current` | `trust` `page-gone` | `warning` | SpecPin cannot confirm this pin | The page was not found, or you cannot view it. It may have been deleted, moved to the trash or restricted. The results below are from the last check. |
| `current` | `trust` `page-unknown` | `warning` | SpecPin cannot confirm this pin | SpecPin could not reach Confluence just now. The results below are from the last check. Reload to try again. |
| `current` | `trust` `rules-changed` | `warning` | This pin is no longer checked | SpecPin's comparison rules were updated. Re-pin to keep watching this page. |
| `current` | `trust` `check-failed` | `warning` | Pinned sections may have changed | The last check did not finish, so the results below may be out of date. |
| `current` | `trust` `page-newer`, or missing | `warning` | Pinned sections may have changed | The page is newer than the last check, so the results below may be out of date. |

**`pageAccessText(page)`**: `none` gives "The page was not found, or you cannot view it, so section names are hidden." `unknown` gives "SpecPin could not reach Confluence just now, so section names are hidden."

**`sampleStepText(stepId)`**

| Step | `label` | `expect` |
|---|---|---|
| `formatting` | Make a formatting-only edit | Adds bold and italic text and an empty line inside the pinned sections. Expect no flag. |
| `other-section` | Edit a section that is not pinned | Changes a sentence under "Gift cards". Expect no flag. |
| `requirement` | Change a requirement | Changes the refund window in the pinned "Refunds" section. Expect a flag on Refunds only. |

**`sampleResultText(result)`**, with `N = result.pageVersion`. `null` gives `null`.

| `action`, `check` | `appearance` | `text` |
|---|---|---|
| `created` | `information` | Sample page created. This issue is pinned to its "Refunds" and "Delivery" sections at version N. |
| `reused` | `information` | Your sample page was used again. This issue is pinned to its "Refunds" and "Delivery" sections at version N. |
| a step, `checked`, `flagged` is 0 | `success` | Version N was published. SpecPin checked it straight away, without waiting for the page event. No pinned section changed, so the issue is not flagged. |
| a step, `checked`, `flagged` above 0 | `warning` | Version N was published. SpecPin checked it straight away, without waiting for the page event. `<flagged>` of `<pinned>` pinned sections changed, so the issue is flagged. |
| a step, `page-behind` | `warning` | Version N was published, but Confluence has not served it yet. Click Check now in a few seconds. |
| a step, `failed` | `warning` | Version N was published, but SpecPin could not check it. Click Check now. |

The words "checked it straight away, without waiting for the page event" are the required statement that the result came from a direct check. Do not shorten them away.

**`sampleGuide(panel)`**: `steps` maps `panel.sample.steps` through `sampleStepText` and drops unknown ids. `canRun` is `panel.canEdit && panel.page.access === 'ok'`. `blockedText` is `null` when `canRun`; "You need edit permission on this issue to run these steps." when not `canEdit`; otherwise "SpecPin cannot read the sample page right now, so the steps are off."

### 11.2 Panel screens

`index.jsx` keeps `status`, `panel`, `editing`. It gains `refreshing`.

- `load()` is as today: spinner, `getPanel`, then `ready` or `error`.
- **`refresh()`** (H2): set `refreshing` true, call `getPanel`. On success replace `panel`. On failure change nothing. Set `refreshing` false. **It never sets `status` to `loading`**, so the pinned view stays mounted and keeps its error message.
- `PinnedView` receives `onReload={refresh}` and `refreshing`. While `refreshing`, its buttons are disabled.

### 11.3 Empty panel

Shown when `panel.pin === null`, top to bottom:

1. One `Text` per sentence of `PIN_INTRO`.
2. **If `panel.canEdit` is false** (H1): `SectionMessage appearance="information"`: "You need edit permission on this issue to pin it." **Nothing else is shown.** No text field, no "Load sections", no sample button.
3. `SampleOffer` (when `canOfferSample(panel)`):
   - `Heading size="small"`: "New to SpecPin?"
   - `Text`: "Creates one page, 'SpecPin sample: Checkout specification', in your personal space or in the first space where you can add pages. Then pins this issue to two of its sections."
   - `LoadingButton appearance="primary"`: **"Try it with a sample page"**. Calls `createSample({})`. `isLoading` while it runs. The pin form below is disabled while it runs.
   - Success: `onPinned(result.data)`. The pinned view opens and shows the result.
   - Failure: `ErrorMessage` with `errorText(error)` under the button. **The pin form below stays usable.** For `SAMPLE_NO_SPACE` and `SAMPLE_NO_CONFLUENCE`, when `siteUrl` is known, also a `Link` to `${siteUrl}/wiki`, opening in a new tab: "Open Confluence".
4. `Heading size="small"`: "Pin a page of your own". Then the stage 3 pin form, unchanged.

When the form is opened from "Change page or sections" (a pin exists), steps 1 to 3 are not shown.

### 11.4 Pinned view

As stage 3, with these changes:

- The banner is `stateBanner(pin, page, canEdit)`.
- The page line: when `panel.sample` is not null, a `Lozenge appearance="new"` "Sample" beside the link. When access is not `ok`, the warning text is `pageAccessText(page)`.
- Section rows use `verdictLozenge(section, pin.trust)`.
- Buttons follow `visibleActions(panel)`. New: `Button` "Reload", calling `onReload`.
- After the section rows and before the action buttons: `SampleGuide` when `sampleGuide(panel)` is not null, then `AgentButton`.

### 11.5 Sample guide

`SampleGuide.jsx`, given `panel`, `onState`, `disabled`:

1. `Heading size="small"`: "Sample walkthrough".
2. `Text`: "Each button edits the sample page for you, then checks it."
3. If `panel.sample.lastResult`: a `SectionMessage` from `sampleResultText`.
4. If `blockedText`: a `Text` with it, and no buttons. Otherwise one row per step: a `LoadingButton` with `label`, and a `Text` with `expect`. A click calls `sampleStep({ step: id, overwrite: false })`. While one runs, all are disabled.
5. Success: `onState(result.data)`.
6. Failure with `SAMPLE_EDITED`: a `SectionMessage appearance="warning"` with `errorText(error)`, a `Button appearance="warning"` "Replace and continue" that calls `sampleStep({ step: id, overwrite: true })`, and a `Button appearance="subtle"` "Cancel".
7. Any other failure: `SectionMessage appearance="error"` with `errorText(error)`.
8. When `panel.page.url` is set: a `Link` to it, new tab, "Open the sample page", and a `Text`: "Or edit the page yourself. Publish the edit, come back and click Check now. Page events can take up to 3 minutes."
9. `Text size="small"`: "These buttons replace the content of the sample page. SpecPin only edits sample pages that it created, and it never deletes a page."

### 11.6 Agent button

`AgentButton.jsx`:

```js
import { rovo } from '@forge/bridge';
```

- On mount, `await rovo.isEnabled()` inside `try`. Show nothing unless it resolved to `true`.
- A `Button appearance="subtle"`: "Ask the SpecPin agent". On click, inside `try`: `await rovo.open({ type: 'forge', agentName: AGENT.name, agentKey: AGENT.key, prompt: AGENT.prompt })`.
- If `open` rejects: a `Text`: "Open Rovo chat and choose the SpecPin agent."

It is shown in the pinned view only. It is a link into chat, not a second action.

---

## 12. Judge-facing documents

**Facts only.** The team writes its own submission text and records its own video. These documents hold install steps, a walkthrough, what each screen means, and limits. They hold no narration to read aloud, no pitch and no Devpost description. A sentence that could be pasted into the submission as the team's own description does not belong here.

Every statement must be true of the merged code, or be marked "written, not yet run on a real site". Use only the verified facts in [2.1](#21-given-by-the-team-as-verified-on-the-development-site-15-december-2026). Do not write that something was tested unless this document or the team says so.

### 12.1 `docs/judge-guide.md` (builder C)

1. **What you need.** A site with Jira and Confluence where you are a site admin. One Jira issue you can edit. One Confluence space where you can add pages; a personal space is enough. Rovo is needed only for the agent.
2. **Install.** Open the installation link. Install into **Jira** first. Open the link again and install into **Confluence** (G20). The team fills in the link and confirms the exact screens on a second site ([15](#15-checks-the-team-must-run-on-the-first-deploy) check 9). Leave a clearly marked placeholder for the link.
3. **The two-minute walkthrough.** The five steps of [1.1](#11-the-judges-two-minutes), with the exact button labels from [11](#11-screens-builder-c) and what appears after each.
4. **What each screen means.** The banner colours. Each lozenge: Unchanged, Unchanged at last check, Changed, Changed (acknowledged), Removed, Renamed, Moved. Acknowledge against Re-pin. Check now. The byline. The overview. The agent.
5. **Try it on your own page.** Edit the sample page by hand, then pin a page of your own.
6. **What permissions the app asks for, and why.** The table in [13.2](#132-scopes).
7. **Known limits.** At least: events can be up to 3 minutes late, so Check now exists. A direct check is used after each sample step. A trashed or deleted page sends SpecPin no event (H9). A section that is renamed and edited at once is reported as removed. A deleted section whose exact text exists elsewhere is reported as moved. Live docs are not supported. One page per issue, at most 20 sections. SpecPin says that text changed, not what changed: it stores no page text. The agent needs Rovo on the site. The sample steps replace the content of the sample page. SpecPin does not delete the sample page.
8. **Removing the sample.** [7.5](#75-how-a-sample-is-labelled-and-removed).

### 12.2 `docs/demo-outline.md` (builder C)

A shot list for a video of 3 to 5 minutes. **An outline of facts to show, not a script.** One table: shot, what is on screen, the fact it shows, the judging criterion, a rough length. No sentences to speak.

It must cover, mapped to the five criteria in [`docs/hackathon/judging-rubric.md`](../hackathon/judging-rubric.md):

| Criterion | Facts to show |
|---|---|
| Technological implementation | The sample page being created on a site with no prepared content. The formatting-only edit: new version, no flag. The requirement change: one of two sections flagged. A hand edit in Confluence and Check now, to show the path is not canned. The `npm test` scorecard: 12 of 12 acceptance cases. One app across Jira and Confluence with no external service |
| Design | The empty panel's two sentences. The states: green, red, acknowledged, and the warning when a page cannot be read. Acknowledge and Re-pin. The byline on the page. The overview |
| Potential impact | The problem as shown on screen: an edit to a page reaches everyone watching it, or no one. The count from the acceptance suite: 37 flags for "watch the page" against 7 expected ([`docs/testing.md`](../testing.md)) |
| Innovation | Section-level pins. A deterministic comparison in code, with the agent reporting the result and not deciding it |
| Presentation | End to end in one take: pin, edit, flag, resolve. The Rovo agent answering from the action. The known limits, stated |

Add a short list, "Before recording": a site with Rovo, the app installed in both products, a fresh issue, the sample page not yet created.

### 12.3 Status documents (builder B)

- **`docs/contracts/data-model.md`** (H7). Replace the status line. State that stage 3 built it and that `stage-3-app.md` section 5 is the reference. Rewrite sections 3 to 5 to what exists: three keys (`pin:`, `check:`, `page:`), `state` and `changedInVersion` computed on read, `mergeView`, transactions for pin and unpin. Add the `sample:` key from [5](#5-storage-the-sample-register). Keep the reasons. Move what is now verified out of "Unverified". Add the trashed-page limit (H9).
- **`docs/architecture.md`**. Update the status line, the components table (agent action built, sample data, the Confluence writer), "Who acts as whom" (the app now writes sample pages as the user), "Verified so far" from [2.1](#21-given-by-the-team-as-verified-on-the-development-site-15-december-2026), and the limits.
- **`README.md`**. Replace the "early development" note and the status table with what is true. Remove "showing the text before and after" and step 4's "before and after text": that view is not built. Say "planned" only for what is not built.
- **`docs/submission-checklist.md`**. Tick only what is true. Code that is merged but not yet run on a real site is not ticked; write "written, not yet run" beside it. Correct the `app.rovo` line: it applies to `rovo:mcp`, which SpecPin does not use (G13).
- **`specpin/README.md`**. Add the new files to the layout table.

---

## 13. Manifest, scopes, package (integrator)

### 13.1 `manifest.yml`

Add the two Rovo modules, one function and two scopes. Everything else stays. This exact text passes `forge lint` (G19).

```yaml
  # A Rovo agent with ONE read-only action. It reports what SpecPin has stored and never writes.
  # No `icon`: an absolute icon URL is avoided on purpose (stage-4.md 17).
  rovo:agent:
    - key: specpin-agent
      name: SpecPin
      description: Reports which Confluence page sections a Jira issue is pinned to, and whether SpecPin found a change in them.
      prompt: |
        You are the SpecPin assistant. SpecPin is an app that pins a Jira issue to sections
        of a Confluence page. When the page is edited, SpecPin's own code compares each
        pinned section with the text that was pinned, and records a result.

        You have one tool: get-pin-status. It is read-only. It returns what SpecPin has
        stored for one Jira issue.

        WHEN TO USE THE TOOL
        Use it when the user asks whether a spec, page or section changed for an issue,
        what an issue is pinned to, or whether a pin is up to date.
        Pass issueKey only when the user named an issue key. Otherwise pass nothing:
        the tool then uses the issue the user is viewing.

        HOW TO ANSWER
        1. Start with the "summary" text from the tool result.
        2. If "status" is "pinned", list every entry of pin.sections: its name and its result.
           Give the page title as a link when page.url is present.
           Give pin.pinnedVersion and pin.lastCheckedVersion.
        3. Repeat every sentence in "cautions". Never leave one out.
        4. If "status" is anything other than "pinned", say what "summary" says and stop.

        WHAT THE RESULTS MEAN
        - unchanged: the section's text is the same as when it was pinned. Formatting-only
          edits, such as bold text or empty lines, count as unchanged.
        - changed: the section's text differs from the pinned text.
        - removed: SpecPin no longer finds the section on the page.
        - renamed or moved: the same text is under another heading. This is not flagged.
        - acknowledged: a person has seen the change and accepted it.
        - pin.overall "not-confirmed": SpecPin cannot confirm the result right now.
          Do not call the pin unchanged. Give the cautions.

        RULES
        - SpecPin's code decides whether a section changed. You report its result. You
          never decide it yourself, and you never correct it.
        - Never say that a section changed, did not change, was renamed, moved or removed
          unless the tool result says so for that section.
        - Never describe what the change was. The tool returns no page text. If the user
          asks what changed, say that SpecPin stores no page text, and point them to the
          page link and to the page history in Confluence.
        - Do not read the page or the issue yourself to fill gaps, and do not guess.
        - Never invent a section name. When pin.sectionNamesHidden is true, say that the
          names are hidden because the user cannot view the page, and use the names the
          tool gives, such as "Section 1".
        - You cannot pin, re-pin, acknowledge, check or change anything. For those, tell
          the user to open the SpecPin panel on the Jira issue.
        - Keep answers short. Use plain words.
      conversationStarters:
        - Has the spec for this issue changed?
        - Which page sections is this issue pinned to?
        - Is SpecPin's check for this issue up to date?
      actions:
        - get-pin-status
  action:
    - key: get-pin-status
      name: Get SpecPin pin status
      function: agent-pin-status
      actionVerb: GET
      description: >
        Read-only. Returns the Confluence page and sections a Jira issue is pinned to in SpecPin,
        and the stored result of SpecPin's comparison for each section.
      inputs:
        issueKey:
          title: Issue key
          type: string
          required: false
          description: The Jira issue key, for example SPEC-2. Leave it out to use the issue the user is viewing.
```

Under `function:` add:

```yaml
    - key: agent-pin-status
      handler: index.agentPinStatus
```

Under `permissions.scopes`, the full list becomes:

```yaml
    # Receive the avi:confluence:updated:page event.
    - read:confluence-content.summary
    # GET /wiki/api/v2/pages/{id}, as the user (resolvers, agent action) and as the app (trigger).
    - read:page:confluence
    # Sample data only: POST /wiki/api/v2/pages and PUT /wiki/api/v2/pages/{id}, as the user,
    # and only for sample pages SpecPin created (stage-4.md 7.4).
    - write:page:confluence
    # Sample data only: GET /wiki/api/v2/spaces, as the user, to find a space for the sample page.
    - read:space:confluence
    # GET /rest/api/3/mypermissions and POST /rest/api/3/issue/bulkfetch, as the user.
    - read:jira-work
    # Every @forge/kvs call (pins, checks, the page index and the sample register).
    - storage:app
```

The agent key, the agent name and the first conversation starter must equal `AGENT` in `view-model.js` ([11.1](#111-view-modeljs)).

After the change, `forge lint` must report no error and no warning, and exactly one approval notice, the major version upgrade. That notice is expected.

### 13.2 Scopes

| Scope | New? | The call that needs it | Why it cannot be avoided |
|---|---|---|---|
| `read:confluence-content.summary` | No | Receiving `avi:confluence:updated:page` | |
| `read:page:confluence` | No | `GET /wiki/api/v2/pages/{id}` | |
| `read:jira-work` | No | `mypermissions`, `issue/bulkfetch`. Now also used by the agent action | |
| `storage:app` | No | `@forge/kvs` | |
| **`write:page:confluence`** | **Yes** | `POST /wiki/api/v2/pages`, `PUT /wiki/api/v2/pages/{id}` (G1, G2) | A one-click sample on a site with no content needs a page to exist. The guided steps need to edit it |
| **`read:space:confluence`** | **Yes** | `GET /wiki/api/v2/spaces` (G3) | Creating a page needs a numeric `spaceId`. There is no other way to learn one |

**Not added:** `delete:page:confluence` (D3), `write:confluence-content` (H9), any Rovo scope (none is documented, G12).

**The cost, stated honestly.** The core of SpecPin only reads. These two scopes exist for sample data alone, and every admin who installs the app is asked for them. They are used only as the user and only on pages in the sample register. If the team later ships to real customers, removing sample data removes both scopes.

Two new scopes make the next deploy a major version. `forge install --upgrade` is then needed in **both** products. That is a team action.

### 13.3 `package.json`

| Field | From | To |
|---|---|---|
| `name` | `jira-issue-panel-ui-kit` | `specpin` |
| `version` | `1.1.55-next.8` | `0.4.0` |
| `main` | `index.js` | `src/index.js` |
| `license` | `MIT` | `UNLICENSED` |

*Why `UNLICENSED`:* `README.md` says no licence has been chosen and all rights are reserved. `MIT` came with the template and contradicts it. This is the team's call (D12).

Make the same four changes at the top of `package-lock.json` by hand (`name`, `version`, and `packages[""]`). Do not run a command that contacts the registry. No package is added: `@forge/bridge` already exports `rovo` (G17). The `test` script already matches `test/app/**/*.test.js`.

---

## 14. Tests and the definition of done

`node:test` and `node:assert/strict`. No Forge, no network. The baseline is 364 passing tests.

### 14.1 Builder A: `test/app/sample/` and `test/app/pins/`

- **The sample page against the real engine** (G21). Pin Refunds and Delivery from `buildSampleDoc(INITIAL_VARIANT)`. For every combination of `formatting`, `otherSection` and `requirement` 0 to 5: `comparePage` gives Delivery `unchanged`, and Refunds `changed` exactly when `requirement % 5 !== 0`. This test is the proof that the two halves of the claim hold for the sample.
- `sectionise(buildSampleDoc(...))` gives six sections, and `findSampleSections` returns `[2, 3]`.
- `nextVariant`: each step, the wrap-around, an unknown step. Two steps in a row never give the same document.
- `rankSpaces`: own personal space first; another person's personal space left out; `system` left out; at most three; an empty list.
- `createPageBody`, `updatePageBody`: `value` is a string that parses back to the document. `parseWriteResponse` and `parseSpacesResponse`: every row of the table in [4.1](#41-confluence-writes-confluencewriter).
- `createConfluenceWriter` with a fake requester: the three paths, the method, the headers, a bad page id.
- `createSampleRepo`: the key, `findForUser` picks the newest of the caller's records and ignores other users', `remove`.
- `createSample`: the happy path stores exactly `sample:`, `pin:` and `page:` keys and returns `action: 'created'`. **A viewer creates nothing** (`FORBIDDEN`, zero writer calls). `SAMPLE_PIN_EXISTS` with zero writer calls. The second click reuses (`action: 'reused'`, zero `createPage` calls). A trashed sample page: the record is dropped and a new page made. A sample page whose headings were removed: the same, and **no `updatePage` call**. First space denied, second works. No space. Title clash, then the title with a time. `listSpaces` throws: `SAMPLE_NO_CONFLUENCE`. The consent error passes through. A stale read after create is retried, with `wait` called.
- `applySampleStep`: **a pin on a page with no record gives `SAMPLE_NOT_SAMPLE` and the fake site saw no call at all.** Formatting step: new version, `check: 'checked'`, `flagged: 0`, both sections `unchanged`. Requirement step: `flagged: 1`, Refunds `changed`, Delivery `unchanged`. Other-section step: `flagged: 0`. A hand edit, then a step: `SAMPLE_EDITED`; with `overwrite: true` it goes through. `conflict`. A stale read after the edit: retried, then `page-behind`. A failing register save still returns a result. `FORBIDDEN`. `NO_PIN`. **A trashed sample page (`trashPage`) gives `PAGE_NOT_ACCESSIBLE` and no `updatePage` call** (G2: an update would restore it).
- `getPanelState`: `trust` for each of the six rules, in order. `sample` null without a record and filled with one. A throwing `sampleRepo` gives `sample: null`. Still no 64-character hex string anywhere in a `PanelState`.
- `validateSampleStep`: each rule. `errors.js`: every new code has a message.
- **Log safety:** no line passed to `log` holds a heading or a sentence of the sample page.

### 14.2 Builder B: `test/app/agent/` and `test/app/detect/`

- `readAgentRequest`: a good input; a bad input falls back to the context; numbers in the context are converted; nothing usable.
- `toAgentFacts`: not pinned; each `overall`; each `trust` with its caution; a missing `trust` counts as not verified; redacted names stay redacted; **no hash, no account id, no time in the JSON** (search it).
- `getAgentFacts`: `need-issue`; `issue-not-visible` when Jira returns nothing; `unavailable` when Jira is not available; `unavailable` when `getPanelState` throws. It never throws.
- **Read-only:** run `getAgentFacts` over the real `getPanelState` and a fake store, and assert the store saw no `set`, `delete` or `transact`.
- `trigger.js` (H4): the five `runTrigger` cases listed under H4.
- `jira-client.js` (H5): a throwing requester gives `false`; the consent error passes; the same for `getVisibleIssues`.
- `confluence-client.js` (H6): two routes. `parsePageResponse` (H9): `trashed` and `deleted` give `not-found`; `current`, `archived`, `historical` and a missing status do not.

### 14.3 Builder C: `test/app/ui/`

Every row of every table in [11.1](#111-view-modeljs): `visibleActions`, `verdictLozenge` with and without `verified`, `stateBanner` (eleven rows), `pageAccessText`, `canOfferSample`, `sampleStepText`, `sampleResultText` (six rows), `sampleGuide`. Two cross-checks: **whenever the banner text names a button, `visibleActions` shows that button**; and **no state with `trust` other than `verified` produces `appearance: 'success'` anywhere**. A test that the two result texts for a checked step contain "without waiting for the page event".

### 14.4 Manual click-through (builder C)

Add to the list in `docs/testing.md`: the empty panel as an editor and as a viewer; the sample button; each of the three steps and the text after each; a hand edit then a step ("Replace and continue"); a second issue reusing the same page; the sample page trashed, then the panel reloaded (warning, not green) and "Try it" again (a new page); `STALE_VIEW` now visible; the agent button with and without Rovo; the agent answering on an issue with a changed pin, an unchanged pin, no pin, and as a user who cannot view the page.

### 14.5 Integration test (integrator)

`test/app/stage4.integration.test.js`, real code on builder A's `createFakeSite`, fake storage, Jira and clock:

1. `createSample`. Expect two sections, both `unchanged`, `trust: 'verified'`.
2. `applySampleStep` `formatting`. Expect no flag.
3. `applySampleStep` `requirement`. Expect Refunds `changed`, Delivery `unchanged`.
4. `getAgentFacts` for that issue. Expect `overall: 'changed'` and the same two results.
5. `handlePageUpdated` with `selfGenerated: true` for the last version: `ignored`. With `false`: `up-to-date`, and no extra page read. The stored result is the same either way.
6. Trash the page. `getPanelState` gives `trust: 'page-gone'`. `stateBanner` is a warning. `getAgentFacts` gives `not-confirmed`.
7. Read `manifest.yml` as text: it contains `key: specpin-agent`, `name: SpecPin`, the `AGENT.prompt` sentence, and none of `webtrigger`, `external:`, `remotes:`, `endpoint:`, `rovo:mcp`, `delete:page`.

### 14.6 Done means

1. `SPECPIN_STRICT=1 npm test` passes from `specpin/`, with more than 364 tests and acceptance at 12 of 12.
2. `npm run lint` reports nothing. `forge lint` reports no error, no warning, and the one approval notice.
3. `git diff --stat main -- specpin/src/engine specpin/test/acceptance specpin/test/unit` is empty.
4. `grep -r "@forge" specpin/src/core` finds nothing.
5. `grep -rn "updatePage\|createPage" specpin/src` finds only `sample-service.js`, `confluence-write.js` and `confluence-writer.js`.
6. `grep -rn "asApp" specpin/src` finds only `confluence-client.js` and the comment in `trigger.js`.
7. `grep -rn "DELETE" specpin/src` finds no HTTP method.
8. The manifest has the six scopes of [13.2](#132-scopes) and nothing else.

Builders do not deploy. Section 15 is for the team.

---

## 15. Checks the team must run on the first deploy

None of this can be proven without a deploy. Run them on the development site, in this order. **Checks 1 and 2 come before any production deploy.**

| No. | Check | How | If it fails |
|---|---|---|---|
| 1 | **The app is still eligible for "Runs on Atlassian"** with the Rovo modules | `forge deploy -e development`, read its eligibility line, then `forge eligibility -e development` (G16) | Remove the agent: the two manifest blocks, the function entry, `agent-action.js`, its export line, `AgentButton`. Nothing else depends on them. Then decide as a team whether the bonus prize is worth the badge |
| 2 | **The deploy is accepted** with the agent's prompt (Atlassian screens agents, G7) | The same deploy | Read the message. Change the prompt, not the action |
| 3 | The sample page is created: Confluence accepts the document | Click "Try it with a sample page" on a fresh issue | Read the HTTP status in `forge logs`. A 400 means a node or attribute in [6.2](#62-content) is refused: report it, do not guess |
| 4 | Both halves, on the real site | The three step buttons. Formatting: no flag. Other section: no flag. Requirement: Refunds only | If the formatting step flags, the engine and the real page disagree. Read the `adf-inventory` log line. Do not change the engine without a contract change |
| 5 | What `selfGenerated` is for an edit SpecPin made as the user | `forge logs` after a step: the `page-check` line says `"reason":"self"` or `"outcome":"up-to-date"` | Nothing to fix: the design works either way. Record the answer in [18](#18-unverified) |
| 6 | The direct check sees the new version at once | The result text after a step says "checked it straight away" | "Confluence has not served it yet" every time: raise the 700 ms wait |
| 7 | **The two-minute target.** A person who did not write the code, on a second site, with a stopwatch: from opening the panel to seeing both results | Follow only `docs/judge-guide.md` | Record the time and where they hesitated. Fix the text, then repeat |
| 8 | Which space the sample page lands in, on a site with a personal space and on one without | Look at the page's location | If the personal space is not found, check `spaceOwnerId` against the account id (G3) |
| 9 | The installation link installs into Jira, then Confluence | A second site, as its admin | Correct the judge guide |
| 10 | **A site without Rovo:** the app installs, the panel works, the agent button is hidden | A site with no Rovo | If the install fails, the agent must go (as check 1) |
| 11 | The agent answers, as the user | Rovo chat on a pinned issue: "Has the spec for this issue changed?" | `unavailable` every time means `asUser()` does not work in an action here (G11). The agent then cannot be shipped safely: do not switch it to `asApp()` |
| 12 | What `payload.context.jira` holds, and whether `issueKey` is a string | Temporarily log only the **names** of its fields | Adjust `readAgentRequest` |
| 13 | The agent does not invent: ask it what the change was, and ask about an issue with no pin | Read the answers | Tighten the prompt |
| 14 | The agent as a user who cannot view the page | A second account | It must say the names are hidden |
| 15 | "Ask the SpecPin agent" opens the chat with the agent | Click it | If `agentKey` is wrong, the fallback text shows. Try the key forms the error names |
| 16 | A trashed pinned page | Trash it, reload the panel | The banner must be a warning. Record whether the read gave 404 or 200 (G5) |
| 17 | Upgrade | `forge install --upgrade` for Jira and for Confluence. A user who used the app before is asked to allow access again | |
| 18 | A space that needs approval before publishing | Only if such a site is at hand | The step shows `SAMPLE_CONFLICT`. Document it |

---

## 16. Decisions taken by default

Each can be overruled by the team. Overruling means changing this document first.

| No. | Decision | The alternative, and what it costs |
|---|---|---|
| D1 | **The app edits the sample page for the user, and the user may also edit it by hand.** Buttons make the two-minute path. The link and "Check now" show it is not canned | Hand edits only: slower, and a judge may edit the wrong section |
| D2 | **The result after a step comes from a direct check**, the same code as "Check now". The page event is never waited for | Waiting for the event: up to 3 minutes, and it may be ignored as self-generated |
| D3 | **No delete scope.** SpecPin never deletes a page. The user deletes the sample page in Confluence | Adding `delete:page:confluence` gives a one-click "Delete sample". It costs a third write scope on the consent screen of an app whose core only reads |
| D4 | **The page goes into the user's personal space, else the first of at most three shared spaces where the create succeeds.** The button's text says so before the click | A space picker: safer on a real site, one more step for the judge. Creating a "SpecPin samples" space: needs a space-create scope |
| D5 | **One sample page per user, reused.** Unpinning keeps it. | One page per issue: a pile of pages |
| D6 | **The register in app storage is the proof of a sample page.** Not a label, not the title | A page label or content property: readable in Confluence, but anyone can set one |
| D7 | **A step replaces the whole page body**, and asks first when the page was edited by hand | Patching the current body: keeps hand edits, but must find nodes in a document Confluence may have reshaped |
| D8 | **The agent's one action is about an issue**, not about a page | The page question duplicates the byline. Two questions in one action make its description vague to the model |
| D9 | **The action uses `asUser()` and fails closed.** No `asApp()` fallback | `asApp()` with a permission check needs another scope and is easy to get wrong |
| D10 | **The action reads stored results. It does not run a check.** It says when a result may be out of date | A compare-without-saving action would be fresher, and is more code for a bonus feature |
| D11 | **The handler still ignores `selfGenerated` events.** | Processing them would be safe, because the handler writes nothing to Confluence, and would check other issues pinned to a sample page sooner. It changes detection code late in the week |
| D12 | `package.json`: `specpin`, `0.4.0`, `UNLICENSED` | The team chooses a licence |
| D13 | **A third step, "Edit a section that is not pinned"**, beyond the two the brief names | Two steps only: the section-level half of the claim is then not shown |
| D14 | **No agent icon.** A generic avatar is shown | A resource icon needs a new resource entry. An absolute URL is avoided ([17](#17-eligibility-risk)) |
| D15 | **A viewer sees no pin form at all**, only the explanation | Letting viewers browse sections is harmless but misleading |
| D16 | `getPage` loses its unused `version` option | Keep it for a later before and after view |
| D17 | A trigger set-up failure **asks for a retry** | Dropping the event is quieter and can miss a change |
| D18 | Trashed or deleted pages: **no new subscription, no new scope.** The panel and the agent refuse to say "unchanged" instead | `avi:confluence:trashed:page` with `write:confluence-content`, if the team approves |

---

## 17. Eligibility risk

**Sample data: no risk found.** Two scopes are added. Scopes are not among the things that cost "Runs on Atlassian" (G15). No egress, no remote, no web trigger is added. The new storage key uses the same key-value store as before.

**Rovo agent: low risk, not confirmed.** What is known:

- The list of things that make an app ineligible does not name Rovo modules (G15).
- The action uses a hosted `function`, not an `endpoint`. An `endpoint` needs a remote, which **would** cost eligibility.
- No `icon` is set, so no outside address enters the manifest.
- No documentation page read says in words that an app with `rovo:agent` and `action` keeps the badge.
- `forge lint` does not report eligibility. `forge eligibility` works only on a deployed version (G16).

So eligibility with the agent **cannot be established before a deploy**. It is check 1 in [15](#15-checks-the-team-must-run-on-the-first-deploy), on the development environment, before production. The agent is built to be removed cleanly if the check fails: two manifest blocks, one function entry, one adapter file, one export line, one button.

**A separate risk, not about the badge.** Atlassian screens agents and "may ... prevent the Agent from being deployed" (G7). A blocked agent blocks the whole deploy. This is check 2.

---

## 18. Unverified

Nothing below was confirmed. Treat each line as an assumption.

**Could change the design**

- Whether an app with `rovo:agent` and `action` stays eligible for "Runs on Atlassian" ([17](#17-eligibility-risk)).
- Whether `api.asUser()` works inside an action function called from Rovo chat. Two official pages disagree (G11). A community post reports it returning nothing in one `rovo:mcp` case.
- Whether an app with Rovo modules installs on a site without Rovo.
- Whether Confluence accepts the sample document of [6.2](#62-content) as written. It uses only common node types, but no page was created to test it.

**Sample data**

- Whether an edit made by the app with `asUser()` arrives with `selfGenerated: true` (G6). The design does not depend on it.
- Whether a read straight after a write can return the older version, or a 404 after a create. The retries in [7.2](#72-createsamplectx-deps) and [7.3](#73-applysamplestepctx-payload-deps) assume it can.
- The HTTP status for an update with a stale version number. The file documents 409 only for content approvals (G2). This design treats every 409 as `conflict`.
- Whether a 400 is what a duplicate title returns.
- Whether `spaceOwnerId` or `authorId` of a personal space equals its person's account id (G3). If not, the personal space is not found and a shared space is used.
- What a create returns when the space has no homepage.
- Whether a brand-new Confluence site has any space at all. If not, the judge sees `SAMPLE_NO_SPACE` and the guide tells them to make one.
- What `requestConfluence` does when the app is installed in Jira only: an error status, or a throw. Both end in `SAMPLE_NO_CONFLUENCE`.
- Whether the as-app trigger can read a page in a personal space. If not, such pins show "could not read" after an event. The direct check is as the user and is not affected.
- How long `createSample` takes on a real site. About eight REST calls against a 25 second limit.

**Agent**

- The real shape of `payload.context`, and whether its `issueKey` and `issueId` are strings. The documentation's example shows numbers.
- Whether `payload.context.jira` is present when the chat is opened with `rovo.open` from the issue panel.
- Whether `context.principal.accountId` is set for an action called from chat.
- What Rovo does when the action throws the consent error. The action returns `unavailable` instead.
- The `agentKey` form that `rovo.open` expects. The documentation says "the key of the Forge Rovo agent module".
- Whether `rovo.isEnabled()` and `rovo.open` work in a `jira:issuePanel`. The page lists two Jira Service Management modules as unsupported and no others.
- Whether the agent, a language model, obeys the prompt. The prompt narrows what it says. It cannot guarantee it. The action returns no page text, so the agent has nothing to describe a change with.
- Whether judges' sites have Rovo.
- That `rovo:skill` also falls under the `app.rovo` rule. That is from the earlier research notes, not re-read here. SpecPin uses neither module.

**Other**

- Whether `GET /wiki/api/v2/pages/{id}` answers 404 or 200 with `status: "trashed"` for a trashed page (G5). H9 covers both.
- Whether `SectionMessage` accepts every appearance named here, and `Button` accepts `warning`. `information`, `warning`, `error` and `success` are already used by the deployed panel.
- The exact screens a judge sees when an installation link covers two products (G20).
- Everything still listed as unverified in [`stage-3-app.md` 21](stage-3-app.md#21-unverified) that is not in [2.1](#21-given-by-the-team-as-verified-on-the-development-site-15-december-2026).

---

## 19. Sources checked

All read on 15 December 2026.

| What | Where |
|---|---|
| Confluence REST v2: create page, update page, delete page, get page, get spaces | <https://dac-static.atlassian.com/cloud/confluence/openapi-v2.v3.json> |
| Confluence events, `selfGenerated`, trashed and deleted scopes | <https://developer.atlassian.com/platform/forge/events-reference/confluence/> |
| `rovo:agent` module | <https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent/> |
| `action` module | <https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/> |
| `rovo:mcp` module, the `app.rovo` rule | <https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/> |
| Function arguments, `principal` | <https://developer.atlassian.com/platform/forge/function-reference/arguments/> |
| `asUser()` in an action function | <https://developer.atlassian.com/platform/forge/read-jira-issues-with-a-rovo-mcp-tool/> |
| `asUser()` and UI Kit modules | <https://developer.atlassian.com/platform/forge/apis-reference/fetch-api-product.requestjira/> |
| Agent tutorials and their scopes | <https://developer.atlassian.com/platform/forge/build-a-jira-issue-analyst-rovo-agent>, <https://developer.atlassian.com/platform/forge/build-a-hello-world-rovo-agent/> |
| Authorize API | <https://developer.atlassian.com/platform/forge/runtime-reference/authorize-api/> |
| Rovo bridge: `open`, `isEnabled` | <https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/rovo/> |
| Runs on Atlassian | <https://developer.atlassian.com/platform/forge/runs-on-atlassian/>, <https://developer.atlassian.com/platform/forge/runs-on-atlassian-apps/> |
| `forge eligibility` | <https://developer.atlassian.com/platform/forge/cli-reference/eligibility/> |
| Invocation limits | <https://developer.atlassian.com/platform/forge/limits-invocation/> |
| App compatibility | <https://developer.atlassian.com/platform/forge/app-compatibility/> |
| Distribution, installation link | <https://developer.atlassian.com/platform/forge/distribute-your-apps/> |
| Installed packages | `@forge/manifest` 13.10.0 (schema), `@forge/api` 8.6.0 (`out/api/fetch.js`, `out/authorization/`), `@forge/bridge` 7.5.0-next.7 (`out/rovo/`), `@forge/react` 12.6.1-next.2, `@atlaskit/forge-react-types` |
| Community report on `asUser()` in `rovo:mcp` (not official) | <https://community.developer.atlassian.com/t/rovo-mcp-api-asuser-returns-undefined-useraccess-enabled-false-despite-hasaccess-true/102510> |
| Baseline | `SPECPIN_STRICT=1 npm test`: 364 passing. `npm run lint`: clean. `forge lint` 16.1.0 on the manifest of [13.1](#131-manifestyml): one approval notice, no error |
