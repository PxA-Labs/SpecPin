# SpecPin stage 3 contract: the app around the engine

> **Status:** proposed by the stage 3 lead on 15 December 2026. Not yet reviewed by the team.
> **Scope:** the core loop only. Pin in Jira, detect on page update, show in Jira, list on the Confluence page.
> **Governs:** stage 3. Where this document disagrees with `data-model.md`, this document wins for stage 3 and section 19 lists every difference, so `data-model.md` can be updated in the same pull request.
> **Does not change:** `specpin/src/engine/` and `specpin/test/acceptance/`. They are finished. If you think the engine or its contract is wrong, report it. Do not edit it.

Three builders implement this in parallel and do not talk to each other. So every function, parameter and return shape that crosses a module boundary is written out here. If something you need is not here, do not invent it: pick the simplest reading, write a comment that starts with `SPEC-GAP:` and report it.

## Contents

1. [What stage 3 builds](#1-what-stage-3-builds)
2. [Platform facts this design rests on](#2-platform-facts-this-design-rests-on)
3. [Module layout and who owns what](#3-module-layout-and-who-owns-what)
4. [The four seams and their fakes](#4-the-four-seams-and-their-fakes)
5. [Storage](#5-storage)
6. [Pure pin model (slice A)](#6-pure-pin-model-slice-a)
7. [Pin repository (slice A)](#7-pin-repository-slice-a)
8. [Resolvers](#8-resolvers)
9. [Pin use cases (slice A)](#9-pin-use-cases-slice-a)
10. [Security decisions](#10-security-decisions)
11. [Detection (slice B)](#11-detection-slice-b)
12. [Development diagnostic: ADF inventory (slice B)](#12-development-diagnostic-adf-inventory-slice-b)
13. [Read models for the byline and the overview (slice B)](#13-read-models-for-the-byline-and-the-overview-slice-b)
14. [Forge adapters and wiring](#14-forge-adapters-and-wiring)
15. [Manifest, scopes and packages](#15-manifest-scopes-and-packages)
16. [User interface (slice C)](#16-user-interface-slice-c)
17. [Tests and the definition of done](#17-tests-and-the-definition-of-done)
18. [Checks the team must run on the first deploy](#18-checks-the-team-must-run-on-the-first-deploy)
19. [Differences from data-model.md](#19-differences-from-data-modelmd)
20. [Decisions taken by default](#20-decisions-taken-by-default)
21. [Unverified](#21-unverified)
22. [Sources checked](#22-sources-checked)

---

## 1. What stage 3 builds

| No. | Feature | Where |
|---|---|---|
| 1 | **Pin.** The user gives a Confluence page (URL or id), sees its sections, ticks up to 20, and pins | Jira issue panel |
| 2 | **Detect.** On `avi:confluence:updated:page`, compare each pin on that page with the new version and store the verdicts | Trigger function |
| 3 | **Show.** Pin state per section, versions pinned and last checked, a clear flag. Actions: Acknowledge, Re-pin, Remove pin, Check now | Jira issue panel |
| 4 | **Page side.** A byline item that lists the issues pinned to the page and which are flagged | Confluence byline |
| 5 | **Overview.** The temporary global page becomes a list of flagged issues | Jira global page |
| 6 | **Clean-up.** `src/spike.js`, `src/resolvers/index.js`, the temporary `src/frontend/index.jsx` are deleted | |

Not in stage 3: sample data, the Rovo agent, the before and after text view, production deploy, a Jira issue property mirror, live flag text in the byline title.

**Why "Check now" is in scope.** Events can be up to 3 minutes late and delivery is not guaranteed. Without a manual check, a lost event means a missed change until the next edit. It reuses the detection code, so it costs one resolver.

**Why the overview is kept.** It costs one resolver and one table, and it is the only way to find flagged issues without opening each one. It is also the **first thing to cut** if time runs out: delete the `jira:globalPage` module, the `overview` resource, the `listFlagged` resolver and `src/frontend/overview/`. Nothing else depends on it.

---

## 2. Platform facts this design rests on

Every row was read on 15 December 2026. "Installed typings" means the `.d.ts` files in `specpin/node_modules` or in the published npm tarball. They show what the package exports, not how the service behaves.

| No. | Fact | Evidence |
|---|---|---|
| F1 | The recommended key-value package is `@forge/kvs`: `import { kvs, WhereConditions } from '@forge/kvs'`. It needs the scope `storage:app`. The old `storage` export of `@forge/api` has had no feature updates since 17 March 2025 | <https://developer.atlassian.com/platform/forge/runtime-reference/storage-api-basic/>, <https://developer.atlassian.com/platform/forge/storage-reference/kvs-migration-from-legacy/> |
| F2 | `kvs.get(key)` returns `undefined` for a missing key. `kvs.set(key, value)` overwrites by default ("last-write-wins"). `kvs.delete(key)` succeeds whether or not the key exists. Values are any JSON type except `null` | <https://developer.atlassian.com/platform/forge/storage-reference/kvs-api/> |
| F3 | `kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(n).cursor(c).getMany()` returns `{ results: [{ key, value }], nextCursor? }`. Default page 10. The prose says maximum 100, a code comment on the same page says 20. Cursors must not be stored | <https://developer.atlassian.com/platform/forge/runtime-reference/storage-api-query/> |
| F4 | `kvs.transact().set(key, value).delete(key).execute()` commits or rolls back all operations together. At most 25 operations, each key once, 4MB | <https://developer.atlassian.com/platform/forge/storage-reference/kvs-transactions/> |
| F5 | **Plain KVS has no conditional write on an existing key.** The transactions page shows no condition, check or version for key-value keys. In the typings, `check` and conditions require an `entityName`, so they exist only for Custom Entities. The one condition for plain keys is `keyPolicy: 'FAIL_IF_EXISTS'` on `set`, which is create-only | Same page, plus `@forge/kvs` 2.1.4 typings (`transaction-api.d.ts`, `interfaces/types.d.ts`) |
| F6 | `jira:issuePanel` properties: `key`, `resource`, `render: native`, `resolver.function`, `title`, `icon` (required), `viewportSize`, `allowMultiple`. Context: `extension.issue.id`, `extension.issue.key`, `extension.project.id`, `extension.project.key`. Only users who can edit the issue see the button that adds the panel | <https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-issue-panel/> |
| F7 | `confluence:contentBylineItem` properties: `key`, `resource`, `render: native`, `resolver.function`, `title` (required), `tooltip`, `icon`, `description`, `viewportSize`, `viewportContainer`, `dynamicProperties`, `contentPropertyKey`. Context: `extension.content.id`, `extension.content.type` (`page` or `blogpost`), `extension.space.id`, `extension.space.key`. Clicking it opens the app in a popup | <https://developer.atlassian.com/platform/forge/manifest-reference/modules/confluence-content-byline-item/> |
| F8 | `jira:globalPage` properties: `key`, `resource`, `render`, `resolver`, `title`, `icon`, `layout` | `@forge/manifest` 13.10.0 schema in `node_modules`. The doc page was not fetched, see 21 |
| F9 | `trigger` properties: `key`, `function`, `events`, optional `filter`. The handler is `async (event, context)`. Events "may take up to 3 minutes to reach your app" | <https://developer.atlassian.com/platform/forge/manifest-reference/modules/trigger/> |
| F10 | Page events need the scope `read:confluence-content.summary`. Payload fields include `eventType`, `selfGenerated`, `updateTrigger`, `content.id`, `content.status`, `content.version.number`. Live docs do not send `updated:page` | <https://developer.atlassian.com/platform/forge/events-reference/confluence/> |
| F11 | A trigger function asks for a retry by **returning** `new InvocationError({ retryAfter, retryReason, retryData })` from `@forge/events`. At most four retries, `retryAfter` at most 900 seconds. A retried event carries `retryContext.retryCount`. Timeouts and out-of-memory errors are retried by the platform | <https://developer.atlassian.com/platform/forge/events-reference/product_events/>, `@forge/events` 3.0.12 typings |
| F12 | `GET /wiki/api/v2/pages/{id}`: scope `read:page:confluence`. `id` is an int64. Query `body-format=atlas_doc_format`, `version=<n>`. Response: `id` (string), `title`, `version.number`, `body.atlas_doc_format.value` (typed **string**), `_links.base`. 404 means "the calling user does not have permission to view the requested page or the page was not found" | Confluence REST v2 OpenAPI file, <https://dac-static.atlassian.com/cloud/confluence/openapi-v2.v3.json>. Human page: <https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-id-get> |
| F13 | `GET /rest/api/3/mypermissions?issueId=<id>&permissions=EDIT_ISSUES`: scope `read:jira-work`. Response `permissions.EDIT_ISSUES.havePermission` (boolean) | Jira REST v3 OpenAPI file, <https://developer.atlassian.com/cloud/jira/platform/swagger-v3.v3.json> |
| F14 | `POST /rest/api/3/issue/bulkfetch` with `{ issueIdsOrKeys, fields }`: scope `read:jira-work`, up to 100 issues. Response `{ issues: [{ id, key, fields }], issueErrors }`. Issues that are not found, or that the user may not view, are **not returned** | Same file |
| F15 | `api.asUser().requestConfluence(route, options)` and `api.asApp()...` from `import api, { route } from '@forge/api'`. With `asUser()`, a missing consent raises an error. If the app does not catch it, the user is asked to grant access. In `@forge/api` 8.6.0 that error has `name === 'NEEDS_AUTHENTICATION_ERR'` | <https://developer.atlassian.com/platform/forge/apis-reference/fetch-api-product.requestconfluence/>, `node_modules/@forge/api/out/api/errors.js` |
| F16 | Resolver: `resolver.define(name, ({ payload, context }) => ...)`. `context` has `accountId` and `extension`. Resolver context parameters are "guaranteed to be secure, unalterable, and valid to be used for authorization". `payload` comes from the browser | <https://developer.atlassian.com/platform/forge/runtime-reference/custom-ui-resolver/>, <https://developer.atlassian.com/platform/forge/app-context-security/> |
| F17 | `getAppContext()` from `@forge/api` returns `environmentType` (for example `DEVELOPMENT`) and `invocationRemainingTimeInMillis()` | <https://developer.atlassian.com/platform/forge/runtime-reference/app-context-api/> |
| F18 | Invocation limits: 25 runtime seconds is the general row. 900 seconds applies only to async events and scheduled triggers. Front-end request 500KB, response 5MB. 100 log lines per invocation | <https://developer.atlassian.com/platform/forge/limits-invocation/> |
| F19 | `useProductContext()` from `@forge/react` is `undefined` while loading. It has `extension` and `siteUrl` (for example `https://example.atlassian.net`) | <https://developer.atlassian.com/platform/forge/ui-kit/hooks/use-product-context/> |
| F20 | These UI Kit components are exported by the installed `@forge/react` 12.6.1-next.2: `Stack`, `Inline`, `Box`, `Heading`, `Text`, `Textfield`, `Label`, `HelperMessage`, `ErrorMessage`, `Button`, `LoadingButton`, `ButtonGroup`, `Checkbox`, `SectionMessage`, `Lozenge`, `Badge`, `Link`, `Spinner`, `EmptyState`, `DynamicTable`, `User`. There is no `Table` | `node_modules/@forge/react/out/components/*.d.ts`, <https://developer.atlassian.com/platform/forge/ui-kit/components/> |
| F21 | One app across both products: Jira required, Confluence optional. Single site only. The app is installed into Jira first | <https://developer.atlassian.com/platform/forge/app-compatibility> |
| F22 | The manifest in [15.1](#151-manifestyml) validates against the JSON schema in the installed `@forge/manifest` 13.10.0. Adding an invented property to the byline module fails that check | Run locally with `ajv`. `forge lint` itself was run only on the current manifest (16.1.0, no issues) |

Given by the team as already verified on the development site, and not repeated here: the event arrives with `content.id`, `content.version.number`, `updateTrigger` and `selfGenerated`; `ignoreSelf` does not work for Confluence events; `GET /wiki/api/v2/pages/{id}?version=N&body-format=atlas_doc_format` works with `api.asApp()`; a `webtrigger` module loses "Runs on Atlassian".

**Hard limits that follow.** No `webtrigger`. No `permissions.external`. No remote backend. No Custom UI. No HTML elements.

---

## 3. Module layout and who owns what

### 3.1 Layers

```text
frontend (UI Kit)  --invoke-->  adapters/resolvers.js  -->  core/*  -->  engine/*
Confluence event   ---------->  adapters/trigger.js    -->  core/*  -->  engine/*
                                adapters/*  (the ONLY files that import @forge/*)
```

- `core/` is plain JavaScript. It imports from `engine/index.js`, from other `core/` files and from Node built-ins. **Nothing in `core/` imports `@forge/*`.** Every outside thing (storage, Confluence, Jira, the clock) arrives as a parameter.
- `adapters/` is thin. It builds the real dependencies and calls `core/`. It has no branching logic worth testing.
- *Reason:* `core/` can then be tested with `node --test` and in-memory fakes, with no Atlassian site.

### 3.2 Files

All paths are under `specpin/`. **A file has exactly one owner. Do not edit a file you do not own.**

| Path | Owner | Contents |
|---|---|---|
| `src/core/errors.js` | A | `AppError`, `ok`, `fail`, error codes and messages ([8.2](#82-one-error-convention)) |
| `src/core/validate.js` | A | Context readers, payload validators, `parsePageRef` ([8.4](#84-validation)) |
| `src/core/pin-model.js` | A | Record builders, `mergeView`, `deriveState` ([6](#6-pure-pin-model-slice-a)) |
| `src/core/pin-store.js` | A | Key helpers and `createPinRepo(kv)` ([7](#7-pin-repository-slice-a)) |
| `src/core/pin-service.js` | A | Use cases behind the issue panel resolvers ([9](#9-pin-use-cases-slice-a)) |
| `src/adapters/kvs-storage.js` | A | The storage seam over `@forge/kvs` |
| `src/adapters/resolvers.js` | A | All resolver definitions |
| `test/app/pins/` | A | Tests and `fakes.js` for slice A |
| `src/core/check-model.js` | B | `buildCheckRecord`, `buildErrorCheck` ([11.2](#112-building-a-check-record)) |
| `src/core/page-check.js` | B | `handlePageUpdated`, `checkIssueNow` ([11](#11-detection-slice-b)) |
| `src/core/adf-inventory.js` | B | The development diagnostic ([12](#12-development-diagnostic-adf-inventory-slice-b)) |
| `src/core/confluence-page.js` | B | `parsePageResponse` ([14.2](#142-confluence-client-b)) |
| `src/core/page-summary.js` | B | `getPageSummary`, `listFlagged` ([13](#13-read-models-for-the-byline-and-the-overview-slice-b)) |
| `src/adapters/confluence-client.js` | B | The Confluence seam |
| `src/adapters/jira-client.js` | B | The Jira seam |
| `src/adapters/trigger.js` | B | The trigger function |
| `src/index.js` | B | Re-exports `handler` and `onPageUpdated` |
| `manifest.yml`, `package.json`, `package-lock.json` | B | [15](#15-manifest-scopes-and-packages) |
| `test/app/detect/`, `test/app/integration.test.js` | B | Tests and `fakes.js` for slice B |
| `src/frontend/panel/`, `src/frontend/byline/`, `src/frontend/overview/`, `src/frontend/shared/` | C | [16](#16-user-interface-slice-c) |
| `test/app/ui/` | C | Tests for `shared/view-model.js` |
| **Deleted:** `src/spike.js`, `src/resolvers/index.js` | B | Day-1 code |
| **Deleted:** `src/frontend/index.jsx` | C | Day-1 panel |
| `docs/contracts/data-model.md`, `docs/architecture.md` | A | Update to match section 19 |
| `docs/testing.md`, `docs/development.md` | C | Add the manual click-through list ([17.5](#175-manual-click-through-written-by-c)) |

### 3.3 Rules for all three slices

- ES module syntax. Relative imports **include the file extension**: `import { ok } from './errors.js'`. Plain Node needs it.
- Small functions. JSDoc on every export. Comments say *why*.
- **Logging.** Every line starts with `[specpin]`. Log only ids, version numbers, counts, hash prefixes (first 8 characters), verdicts and error codes. **Never** log a heading title, a section label, a page title, an issue summary, page text, an account id, or an error message taken from an HTTP response.
- Each slice keeps its test fakes in its own folder. The fake for one seam may therefore exist twice (A and B both fake Confluence). *Reason:* two builders writing one shared file at the same time is worse than twenty duplicated lines.
- Slices meet only through the interfaces in this document. Slice B's `core/` files get pins through an injected `pinRepo` and never import `pin-model.js` or `pin-store.js`. Slice A's `core/` files never import slice B's `core/` files. Only the two wiring files, `adapters/resolvers.js` and `adapters/trigger.js`, import from both slices.
- Run your own tests with `node --test "test/app/<your folder>/"`. The full `SPECPIN_STRICT=1 npm test` is the gate at the end. If a test in a file you do not own fails, report it. Do not fix it.

---

## 4. The four seams and their fakes

A seam is an object with a few async methods. The real one lives in `adapters/`. Tests pass a fake with the same methods.

### 4.1 Storage: `KeyValueStore`

```js
/**
 * @typedef {Object} KeyValueStore
 * @property {(key: string) => Promise<any|undefined>} get
 *   The stored value, or undefined when the key does not exist.
 * @property {(key: string, value: Object) => Promise<void>} set
 *   Create or overwrite. `value` is a plain object, never null.
 * @property {(key: string) => Promise<void>} delete
 *   Succeeds when the key does not exist.
 * @property {(prefix: string, options?: { maxItems?: number }) =>
 *            Promise<{ items: Array<{ key: string, value: any }>, truncated: boolean }>} listByPrefix
 *   Every entry whose key begins with `prefix`, paged internally. Stops after
 *   `maxItems` (default 200) and then reports truncated: true.
 * @property {(ops: Array<{ type: 'set', key: string, value: Object } | { type: 'delete', key: string }>) =>
 *            Promise<void>} transact
 *   All operations succeed or none does. 1 to 25 operations, each key once.
 */
```

Fake, `createFakeKv()`: a `Map`. In addition to the five methods it has:

| Member | Behaviour |
|---|---|
| `dump()` | A plain object copy of everything stored |
| `calls` | Array of `{ method, key }` (or `{ method, prefix }`, or `{ method: 'transact', keys }`), in call order |
| `failNext(method, error?)` | The next call of that method rejects with `error` (default `new Error('fake storage failure')`) and changes nothing |

The fake must copy values on the way in and on the way out (`structuredClone`), so a test catches code that mutates a stored object. `transact` rejects, and writes nothing, when given 0 or more than 25 operations or the same key twice. `set` rejects `null` and `undefined`.

### 4.2 Confluence: `ConfluenceClient`

```js
/**
 * @typedef {Object} PageData
 * @property {string} id
 * @property {string} title       Display only. Never stored, never logged.
 * @property {number} version     The version number of the returned page.
 * @property {string|null} url    Absolute web address of the page, or null.
 * @property {Object|null} doc    Parsed ADF document. null when withBody was false.
 *
 * @typedef {{ ok: true, page: PageData } |
 *           { ok: false, reason: 'not-found'|'rate-limited'|'bad-body'|'error',
 *             status: number|null, retryAfterSeconds: number|null }} PageResult
 *
 * @typedef {Object} ConfluenceClient
 * @property {(pageId: string, options?: { version?: number, withBody?: boolean }) => Promise<PageResult>} getPage
 *   Without `version`: the current published version. `withBody` defaults to true.
 */
```

| `reason` | When |
|---|---|
| `not-found` | HTTP 404 or 403. The API does not say whether the page is missing or hidden from the caller (F12) |
| `rate-limited` | HTTP 429. `retryAfterSeconds` from the `Retry-After` header, else `null` |
| `bad-body` | HTTP 200 with `withBody` true, but the body is missing, is not JSON, or is not `{ type: 'doc', content: [...] }` |
| `error` | Any other status |

`getPage` returns a result for every HTTP status. It does **not** catch thrown exceptions, so the consent error (F15) passes through.

There are two real clients: one made with `api.asUser()` for resolvers, one with `api.asApp()` for the trigger. `core/` cannot tell them apart and does not need to.

Fake, `createFakeConfluence({ pages })`, where `pages` is `{ [pageId]: { title, url, versions: { [n]: doc } } }`. `getPage` returns the highest version when none is asked for, and `not-found` for an unknown page or version. Extra members: `setResult(pageId, pageResult)` forces that result for every call on that page, `addVersion(pageId, n, doc)`, and `calls` (array of `{ pageId, version, withBody }`).

### 4.3 Jira: `JiraClient`

```js
/**
 * @typedef {Object} JiraClient
 * @property {(issueId: string) => Promise<boolean>} canEditIssue
 *   true only when Jira answers that the calling user has EDIT_ISSUES on this issue.
 *   Any other answer, including an HTTP error, is false.
 * @property {(issueIds: string[]) =>
 *            Promise<{ available: boolean, issues: Array<{ id: string, key: string, summary: string }> }>} getVisibleIssues
 *   The issues among `issueIds` that the calling user may view. `available` is false
 *   when Jira could not be asked. `issues` is then [].
 */
```

Both run as the user. Fake, `createFakeJira({ canEdit = true, available = true, visible = {} })`, where `visible` is `{ [issueId]: { key, summary } }`. It records `calls`.

### 4.4 Clock

```js
/** @typedef {{ now: () => Date }} Clock */
```

Fake, `createFakeClock(isoString)`, with `advance(ms)`. **A test must advance the clock between a pin and a re-pin.** `pinnedAt` identifies a baseline ([5.3](#53-how-a-check-is-matched-to-its-baseline)).

### 4.5 The pin repository as a seam for slice B

Slice B reads and writes pins only through the `PinRepo` interface in [7.2](#72-interface). In its unit tests it uses its own `createFakePinRepo(views)`, which keeps `PinView` objects in an array, stores what `saveCheck` receives in `savedChecks`, and can be told `failNextSave()`. This is how slice B is built and tested before slice A exists.

---

## 5. Storage

### 5.1 Package and scope

`@forge/kvs` with `storage:app` (F1). Not Custom Entities: they need entity and index definitions in the manifest, and two prefix lookups do not need them. Not the legacy `storage` export: it is unsupported (F1).

### 5.2 Keys

| Key | Value | Written by |
|---|---|---|
| `pin:<issueId>` | `PinRecord` ([5.4](#54-pinrecord)) | User actions only: pin, re-pin, acknowledge |
| `check:<issueId>` | `CheckRecord` ([5.5](#55-checkrecord)) | Checks only: the trigger and Check now |
| `page:<pageId>:<issueId>` | `{ "issueId": "<issueId>" }` | Pin and unpin, in the same transaction as `pin:` |

`issueId` and `pageId` are digit strings, so keys hold only letters, digits and `:`. Listing by page is `listByPrefix('page:<pageId>:')`. The trailing colon matters: without it, page `12` would also match page `123`.

`pin:` and `page:` are exactly the keys of `data-model.md` 3.1. `check:` is new. The next section says why.

### 5.3 The read-modify-write race, and how it is closed

`data-model.md` section 9 lists the race as unverified: the handler and the user's actions both read the pin record, change it and write it all back. If they interleave, one write undoes the other. The two worst cases it names are a re-pin lost under a stale handler write, and an unpinned record written back by the handler with no `page:` entry.

Its first proposed fix is a `revision` field with a conditional write. **That is not available**: plain KVS has no conditional write on an existing key (F5).

**Decision: its second proposed fix. Split the record by writer.**

- A user action writes `pin:` and never `check:`. A check writes `check:` and never `pin:`. So the handler **cannot** overwrite a baseline or an acknowledgement, and it **cannot** bring a deleted pin back. Those two races are gone by construction, not narrowed.
- `state` and `changedInVersion` are **not stored**. They are computed from the two records when they are read ([6.3](#63-mergeviewpin-check)). So there is no stored `state` for two writers to disagree about.
- What the rest of the app sees is the merged `PinView`. It has every field of the `data-model.md` 4.1 record with the same meaning.

#### How a check is matched to its baseline

A `CheckRecord` copies `pinnedAt` from the pin it was computed against. `mergeView` uses a check only when `check.pinnedAt === pin.pinnedAt`. Otherwise it ignores the check and shows the pin as freshly pinned.

*Reason:* the handler reads the pin, the user re-pins, the handler writes a check computed against the old baseline. That check is now harmless: its `pinnedAt` does not match, so it is ignored, and the next check overwrites it.

#### What is still last-write-wins, and why that is accepted

| Race | Result | Why accepted |
|---|---|---|
| Two checks for the same pin at once, for versions 8 and 9 | Both read the latest page (11.3 step 5), so both compute the same answer. Before: `check:` could end at version 8 | `saveCheck` re-reads just before writing and refuses to replace a newer check ([7.3](#73-savecheck)). That leaves a window of one storage round trip. A wrong result is an *older correct* result, the panel shows `lastCheckedVersion`, and Check now repairs it |
| Two users act on the same issue at once | The later write wins | Both are deliberate actions by people who can edit the issue. Audit fields say who won |
| The user acknowledges while a newer check lands | The acknowledged hash is the older one | This is the right answer: the newer change is not acknowledged, so the pin shows `changed` again. `seenVersion` ([9.4](#94-acknowledgepin)) rejects most of these earlier |
| A check lands just after an unpin | An orphan `check:` key | `saveCheck` refuses when the pin is gone. If it slips through the window, the orphan is ignored (no pin) and is deleted by the next pin on that issue |

### 5.4 `PinRecord`

```json
{
  "schemaVersion": 1,
  "issueId": "10042",
  "issueKey": "SPEC-2",
  "pageId": "98765",
  "pinnedVersion": 7,
  "normaliserVersion": 1,
  "pinnedAt": "2026-12-16T09:30:00.000Z",
  "pinnedBy": "<Atlassian account id>",
  "sections": [
    {
      "pinId": "s1",
      "pinnedPath": ["Checkout", "Refunds"],
      "pinnedOccurrence": 1,
      "hash": "<64 lowercase hex characters>",
      "acknowledgedHash": null
    }
  ],
  "acknowledgedAt": null,
  "acknowledgedBy": null
}
```

- `pinId` is `s1`, `s2`, ... in page order. No randomness.
- `issueKey` is display text. It is rewritten from the trusted context on every user write, and never trusted.
- `acknowledgedHash` is `null`, a hash, or the string `"removed"` (`data-model.md` 5.2).
- 1 to 20 sections.

### 5.5 `CheckRecord`

```json
{
  "schemaVersion": 1,
  "issueId": "10042",
  "pageId": "98765",
  "pinnedAt": "2026-12-16T09:30:00.000Z",
  "lastCheckedVersion": 8,
  "checkedAt": "2026-12-16T10:02:11.000Z",
  "sections": [
    {
      "pinId": "s1",
      "path": ["Checkout", "Refunds"],
      "occurrence": 1,
      "verdict": "changed",
      "currentHash": "<64 hex characters, or null when removed>",
      "sinceVersion": 8
    }
  ],
  "lastError": null
}
```

- `sinceVersion` is the page version at which this section's `verdict` and `currentHash` last became what they are now.
- `lastError` is `null` or `{ "code": "<code>", "version": 9, "at": "<ISO time>" }`. It says the newest attempt failed and the observations above are older than the page. Codes are in [11.4](#114-what-can-go-wrong-and-what-happens).

### 5.6 What is never stored

Page bodies, section text, page titles, issue summaries, tokens, email addresses, display names, query cursors. The only page text in storage is heading titles inside paths (ADR 0004, `data-model.md` section 7).

---

## 6. Pure pin model (slice A)

File `src/core/pin-model.js`. Pure functions: no I/O, no clock, arguments never changed.

### 6.1 Constants

```js
export const SCHEMA_VERSION = 1;
/** Contract open question 12, default 20. */
export const MAX_SECTIONS = 20;
/** data-model.md 5.2: stands in for the hash of a removed section. */
export const REMOVED_SENTINEL = 'removed';
/** A pin record larger than this is refused. KVS allows 240 KiB per value. */
export const MAX_PIN_BYTES = 200000;
```

### 6.2 `PinView`

The merged picture of one pin. Slice B and the read models receive it. It is never stored.

```js
/**
 * @typedef {Object} PinViewSection
 * @property {string} pinId
 * @property {string[]} pinnedPath
 * @property {number} pinnedOccurrence
 * @property {string} hash                    The baseline.
 * @property {string|null} acknowledgedHash
 * @property {string[]} path                  Where the section is now.
 * @property {number} occurrence
 * @property {'unchanged'|'changed'|'renamed'|'moved'|'removed'} verdict
 * @property {string|null} currentHash
 * @property {number} sinceVersion
 * @property {boolean} flagged                verdict is 'changed' or 'removed'
 * @property {boolean} acknowledged           flagged, and (currentHash ?? 'removed') === acknowledgedHash
 *
 * @typedef {Object} PinView
 * @property {number} schemaVersion
 * @property {string} issueId
 * @property {string} issueKey
 * @property {string} pageId
 * @property {number} pinnedVersion
 * @property {number} normaliserVersion
 * @property {string} pinnedAt
 * @property {string} pinnedBy
 * @property {string|null} acknowledgedAt
 * @property {string|null} acknowledgedBy
 * @property {PinViewSection[]} sections
 * @property {'current'|'changed'|'acknowledged'} state
 * @property {number} lastCheckedVersion
 * @property {number|null} changedInVersion
 * @property {string|null} checkedAt
 * @property {{ code: string, version: number, at: string }|null} lastError
 * @property {boolean} needsRepin             pin.normaliserVersion !== NORMALISER_VERSION
 */
```

### 6.3 `mergeView(pin, check)`

```js
/**
 * @param {PinRecord} pin
 * @param {CheckRecord|undefined|null} check
 * @returns {PinView}
 */
export function mergeView(pin, check) {}
```

1. The check is **usable** when it exists, `check.pinnedAt === pin.pinnedAt` and `check.pageId === pin.pageId`.
2. For each section of `pin`, in order: copy the five baseline fields. Then, if the check is usable and has an entry with the same `pinId`, copy `path`, `occurrence`, `verdict`, `currentHash`, `sinceVersion` from it. Otherwise use the fresh values: `path = pinnedPath`, `occurrence = pinnedOccurrence`, `verdict = 'unchanged'`, `currentHash = hash`, `sinceVersion = pin.pinnedVersion`.
3. Set `flagged` and `acknowledged` as defined in 6.2.
4. `lastCheckedVersion`, `checkedAt`, `lastError` come from a usable check. Otherwise `pin.pinnedVersion`, `null`, `null`.
5. `state = deriveState(sections)`.
6. `changedInVersion`: `null` when `state` is `current`. When `changed`: the smallest `sinceVersion` among sections that are flagged and not acknowledged. When `acknowledged`: the smallest `sinceVersion` among flagged sections.

```js
/**
 * data-model.md 4.2. No flagged section: 'current'. Every flagged section acknowledged:
 * 'acknowledged'. Otherwise 'changed'.
 * @param {Array<{ flagged: boolean, acknowledged: boolean }>} sections
 * @returns {'current'|'changed'|'acknowledged'}
 */
export function deriveState(sections) {}
```

### 6.4 Builders

```js
/**
 * A new baseline. Used by pin and by re-pin.
 * @param {Object} input
 * @param {string} input.issueId
 * @param {string} input.issueKey
 * @param {string} input.pageId
 * @param {number} input.pageVersion
 * @param {string} input.accountId
 * @param {string} input.nowIso
 * @param {Array<{ pinId?: string, path: string[], occurrence: number, hash: string }>} input.sections
 *   pinId is kept when given (re-pin), else assigned 's1', 's2', ... in array order.
 * @returns {PinRecord}  normaliserVersion = NORMALISER_VERSION, acknowledge fields null.
 * @throws {AppError} VALIDATION when sections is empty or longer than MAX_SECTIONS.
 * @throws {AppError} PIN_TOO_LARGE when Buffer.byteLength(JSON.stringify(record)) > MAX_PIN_BYTES.
 */
export function buildPinRecord(input) {}

/**
 * data-model.md 5.3 step 2 and 3. For every section of `view` that is flagged, set
 * acknowledgedHash = currentHash ?? REMOVED_SENTINEL. Other sections keep theirs.
 * @param {PinView} view
 * @param {string} accountId
 * @param {string} nowIso
 * @returns {PinRecord}  Same baseline, same pinnedAt.
 */
export function buildAcknowledgedPin(view, accountId, nowIso) {}

/**
 * What the engine needs for one pin: data-model.md 5.2 step 5.
 * @param {PinView} view
 * @returns {Array<{ pinId: string, path: string[], occurrence: number, hash: string }>}
 */
export function toEngineInput(view) {}
```

---

## 7. Pin repository (slice A)

File `src/core/pin-store.js`.

### 7.1 Key helpers

```js
export function pinKey(issueId) {}            // 'pin:10042'
export function checkKey(issueId) {}          // 'check:10042'
export function pageIndexKey(pageId, issueId) {}  // 'page:98765:10042'
export function pageIndexPrefix(pageId) {}    // 'page:98765:'
```

### 7.2 Interface

```js
/**
 * @param {KeyValueStore} kv
 * @returns {PinRepo}
 */
export function createPinRepo(kv) {}

/**
 * @typedef {Object} PinRepo
 * @property {(issueId: string) => Promise<PinView|null>} getView
 * @property {(pageId: string, options?: { maxItems?: number }) =>
 *            Promise<{ views: PinView[], dangling: number, truncated: boolean }>} listViewsForPage
 * @property {(options?: { maxItems?: number }) =>
 *            Promise<{ views: PinView[], truncated: boolean }>} listAllViews
 * @property {(pin: PinRecord, options?: { previousPageId?: string|null }) => Promise<void>} savePin
 * @property {(pin: PinRecord) => Promise<'saved'|'gone'>} saveAcknowledgement
 * @property {(check: CheckRecord) => Promise<'saved'|'stale'|'gone'>} saveCheck
 * @property {(issueId: string, pageId: string) => Promise<void>} deletePin
 */
```

| Method | Exactly what it does |
|---|---|
| `getView` | `get(pinKey)`. Missing: `null`. Else `get(checkKey)` and `mergeView` |
| `listViewsForPage` | `listByPrefix(pageIndexPrefix(pageId), { maxItems })` (default 200). For each entry, `getView(value.issueId)`. Count it as `dangling`, and leave it out, when the view is `null` or its `pageId` differs. *Reason:* `data-model.md` 3.1 |
| `listAllViews` | `listByPrefix('pin:')` and `listByPrefix('check:')`, each with `maxItems` (default 200). Merge by issue id in memory. `truncated` when the pin listing was truncated |
| `savePin` | **One transaction:** set `page:<pin.pageId>:<issueId>`, set `pin:<issueId>`, delete `check:<issueId>`, and, when `previousPageId` is given and differs from `pin.pageId`, delete `page:<previousPageId>:<issueId>` |
| `saveAcknowledgement` | Re-reads `pin:`; returns `'gone'` when it is missing or `pinnedAt`/`pageId` differ (the service then throws `STALE_VIEW`). Otherwise one transaction sets `pin:` and `page:` (so a revived pin is still indexed). It must **not** touch `check:` |
| `saveCheck` | See 7.3 |
| `deletePin` | **One transaction:** delete `pin:`, `check:`, `page:<pageId>:<issueId>` |

*Why a transaction for pin and unpin:* `data-model.md` 3.1 asks for it "once its API is verified". It is (F4). A pin without its index entry, the worst failure in that document, can no longer happen through a half-finished write.

*Why `savePin` deletes `check:`:* a new baseline makes the old observations meaningless. `mergeView` would ignore them anyway. Deleting keeps storage tidy.

### 7.3 `saveCheck`

1. `get(pinKey(check.issueId))`. Missing, or its `pinnedAt` differs from `check.pinnedAt`: return `'gone'`. Write nothing.
2. `get(checkKey(check.issueId))`. If it exists, has the same `pinnedAt`, and its `lastCheckedVersion` is **greater than** `check.lastCheckedVersion`: return `'stale'`. Write nothing.
3. `set(checkKey, check)`. Return `'saved'`.

An equal version is written. *Reason:* the result is the same, and a successful repeat must be able to clear `lastError`.

---

## 8. Resolvers

One Forge function, `resolver`, serves all three UI modules. All definitions are in `src/adapters/resolvers.js` (A).

### 8.1 Table

| Name | Module | Payload | `data` on success | Core function |
|---|---|---|---|---|
| `getPanel` | Issue panel | `{}` | `PanelState` | A `getPanelState` |
| `listSections` | Issue panel | `{ pageRef: string }` | `SectionList` | A `listSections` |
| `createPin` | Issue panel | `{ pageId: string, pageVersion: number, sectionIndexes: number[] }` | `PanelState` | A `createPin` |
| `acknowledge` | Issue panel | `{ seenVersion: number }` | `PanelState` | A `acknowledgePin` |
| `repin` | Issue panel | `{}` | `PanelState` | A `repin` |
| `unpin` | Issue panel | `{}` | `PanelState` | A `unpin` |
| `checkNow` | Issue panel | `{}` | `PanelState` | B `checkIssueNow`, then A `getPanelState` |
| `getPageSummary` | Byline | `{}` | `PageSummary` ([13.1](#131-getpagesummary)) | B `getPageSummary` |
| `listFlagged` | Global page | `{}` | `FlaggedList` ([13.2](#132-listflagged)) | B `listFlagged` |

**No payload carries an issue id, an issue key, a page id for an existing pin, a heading path or a hash.** The issue and the byline page come from `context` ([10.1](#101-a-the-issue-comes-from-the-context)).

### 8.2 One error convention

Every resolver returns one of these two shapes and nothing else:

```js
{ ok: true, data: <shape from the table> }
{ ok: false, error: { code: '<CODE>', message: '<sentence for the user>', details: <object or undefined> } }
```

`src/core/errors.js` (A):

```js
/** An expected failure. `code` is one of ERROR_MESSAGES' keys. */
export class AppError extends Error {
  /** @param {string} code  @param {Object} [details]  Never put page text in details, except SECTION_GONE. */
  constructor(code, details) {}
}
/** @returns {{ ok: true, data: any }} */
export function ok(data) {}
/** @returns {{ ok: false, error: { code: string, message: string, details?: Object } }} */
export function fail(code, details) {}
/** Code to user message. */
export const ERROR_MESSAGES = { /* table below */ };
/**
 * Turn the outcome of checkIssueNow (11.5) into an error, or null when the check worked.
 * @param {{ outcome: string }} result
 * @returns {AppError|null}
 */
export function checkOutcomeToError(result) {}
```

| Code | Message | Raised when |
|---|---|---|
| `VALIDATION` | "That request was not valid. Reload the panel and try again." | A payload field fails [8.4](#84-validation). `details.field` names it |
| `WRONG_CONTEXT` | "This action is not available here." | The context has no account id, or lacks the issue or page the resolver needs |
| `FORBIDDEN` | "You need permission to edit this issue to change its pin." | A changing action, and `canEditIssue` is false |
| `NO_PIN` | "This issue is not pinned to a page." | An action that needs a pin finds none |
| `PAGE_REF_INVALID` | "Enter a Confluence page address from this site, or a page id." | `parsePageRef` fails. `details.reason` is `tiny-link` or `unrecognised` |
| `PAGE_NOT_ACCESSIBLE` | "The page was not found, or you do not have permission to view it." | `getPage` as the user gives `not-found` |
| `PAGE_UNREADABLE` | "The page could not be read as sections. SpecPin supports regular Confluence pages." | `getPage` gives `bad-body`, or `sectionise` throws |
| `PAGE_CHANGED` | "The page was edited while you were choosing. Load the sections again." | `createPin`: the current version is not `pageVersion` |
| `SECTION_GONE` | "Some pinned sections no longer exist on the page. Choose sections again." | `repin`: a section is `removed`. `details.missing` is an array of labels |
| `STALE_VIEW` | "The page changed again since you opened this panel. Review the latest state first." | `acknowledge`: `seenVersion` is not the stored `lastCheckedVersion` |
| `RULES_CHANGED` | "SpecPin's comparison rules were updated. Re-pin to keep watching this page." | Check now on a pin with `needsRepin` |
| `PIN_TOO_LARGE` | "These sections have headings too long to store. Choose fewer sections." | `buildPinRecord` |
| `RATE_LIMITED` | "Confluence is busy. Try again in a minute." | `getPage` gives `rate-limited` |
| `UPSTREAM` | "Confluence or Jira did not answer. Try again." | `getPage` gives `error` |
| `INTERNAL` | "Something went wrong in SpecPin. Try again." | Anything unexpected |

`checkOutcomeToError` maps: `checked` and `up-to-date` to `null`; `no-pin` to `NO_PIN`; `page-not-accessible` to `PAGE_NOT_ACCESSIBLE`; `page-unreadable` to `PAGE_UNREADABLE`; `rules-changed` to `RULES_CHANGED`; `rate-limited` to `RATE_LIMITED`; `failed` to `INTERNAL`.

### 8.3 The wrapper

Every definition goes through one wrapper in `adapters/resolvers.js`:

```js
/** Run a resolver body and always answer in the one convention. */
function define(name, body) {
  resolver.define(name, async (request) => {
    try {
      return ok(await body(request));
    } catch (error) {
      // F15: when the user has not yet allowed the app to act for them, Forge must
      // see this error to show the "Allow access" prompt. Swallowing it hides the prompt.
      if (error && error.name === 'NEEDS_AUTHENTICATION_ERR') throw error;
      if (error instanceof AppError) return fail(error.code, error.details);
      // Unknown error: log its class only. A message could quote page or issue text.
      console.error('[specpin] resolver-error', JSON.stringify({ resolver: name, name: String(error && error.name) }));
      return fail('INTERNAL');
    }
  });
}
```

Core functions return plain data on success and throw `AppError` on an expected failure.

### 8.4 Validation

`src/core/validate.js` (A). Each validator returns the cleaned value or throws `AppError('VALIDATION', { field })`. A payload that is not a plain object, or that has a key not listed for that resolver, is rejected.

```js
/** @returns {{ accountId: string, issueId: string, issueKey: string }}  @throws AppError WRONG_CONTEXT */
export function readIssueContext(context) {}
/** @returns {{ accountId: string, pageId: string }}  @throws AppError WRONG_CONTEXT */
export function readPageContext(context) {}
/** @returns {{ accountId: string }}  @throws AppError WRONG_CONTEXT */
export function readUserContext(context) {}
/** @returns {{ ok: true, pageId: string } | { ok: false, reason: 'tiny-link'|'unrecognised' }} */
export function parsePageRef(input) {}
export function validateListSections(payload) {}   // { pageRef }
export function validateCreatePin(payload) {}      // { pageId, pageVersion, sectionIndexes }
export function validateAcknowledge(payload) {}    // { seenVersion }
export function validateEmpty(payload) {}          // {} or undefined
```

| Value | Rule |
|---|---|
| `context.accountId` | Non-empty string |
| `context.extension.issue.id` | String matching `^[1-9][0-9]{0,18}$` |
| `context.extension.issue.key` | String matching `^[A-Za-z][A-Za-z0-9_]*-[0-9]+$`, at most 255 characters |
| `context.extension.content.id` | String matching `^[1-9][0-9]{0,18}$` |
| `pageRef` | String. After trimming, 1 to 2000 characters |
| `pageId` | String matching `^[1-9][0-9]{0,18}$`. *Reason:* the REST path parameter is an int64 (F12) |
| `pageVersion`, `seenVersion` | Integer from 1 to 2147483647 |
| `sectionIndexes` | Array of 1 to `MAX_SECTIONS` integers, each 0 or more, no duplicates. The upper bound per index is checked against the page in `createPin` |

**Why indexes and not heading paths.** `createPin` refuses unless the page is still at the version the user saw (`PAGE_CHANGED`). Within one published version, `sectionise` gives each section a fixed `index`. So an index identifies a section exactly, and no heading text travels from the browser to the server. There is no path shape to validate because no path is accepted.

#### `parsePageRef`

1. Trim. If it matches `^[1-9][0-9]{0,18}$`, that is the page id.
2. Otherwise parse it with `new URL(...)`. Not a URL, or not `http:` or `https:`: `unrecognised`.
3. If the path contains `/x/` directly after `/wiki` (a short link): `tiny-link`.
4. If the query has `pageId` matching the id rule: that is the page id.
5. If the path matches `/pages/(?:edit-v2/)?([1-9][0-9]{0,18})(?:/|$)`: group 1 is the page id.
6. Otherwise `unrecognised`.

The server does not check the host name. The id is only ever used against this site, as the user, and the panel shows the page title before anything is pinned. The front end adds a soft check ([16.2](#162-issue-panel) step 4). The URL shapes in steps 3 to 5 are observed, not documented (21).

### 8.5 `PanelState` and `SectionList`

```js
/**
 * @typedef {Object} PanelState
 * @property {{ id: string, key: string }} issue
 * @property {boolean} canEdit
 * @property {{ maxSections: number }} limits
 * @property {PanelPage|null} page   null when there is no pin.
 * @property {PanelPin|null} pin
 *
 * @typedef {Object} PanelPage
 * @property {string} id
 * @property {'ok'|'none'|'unknown'} access
 *   'ok': the user can view the page. 'none': Confluence says not found or no permission.
 *   'unknown': Confluence could not be asked (rate limit or error).
 * @property {string|null} title            null unless access is 'ok'.
 * @property {string|null} url              null unless access is 'ok'.
 * @property {number|null} currentVersion   null unless access is 'ok'.
 *
 * @typedef {Object} PanelPin
 * @property {'current'|'changed'|'acknowledged'} state
 * @property {number} pinnedVersion
 * @property {string} pinnedAt
 * @property {string} pinnedBy              Account id. The UI renders it with <User>.
 * @property {number} lastCheckedVersion
 * @property {string|null} checkedAt
 * @property {number|null} changedInVersion
 * @property {string|null} acknowledgedAt
 * @property {string|null} acknowledgedBy
 * @property {boolean} needsRepin
 * @property {{ code: string, version: number }|null} lastError
 * @property {boolean} titlesRedacted       true when page.access is not 'ok'.
 * @property {PanelSection[]} sections
 *
 * @typedef {Object} PanelSection
 * @property {string} pinId
 * @property {string} label          sectionKey(path, occurrence), or 'Section N' when redacted.
 * @property {string} pinnedLabel    sectionKey(pinnedPath, pinnedOccurrence), or 'Section N' when redacted.
 * @property {'unchanged'|'changed'|'renamed'|'moved'|'removed'} verdict
 * @property {boolean} flagged
 * @property {boolean} acknowledged
 * @property {number} sinceVersion
 * @property {{ kind: 'renamed'|'moved', to: string|null }|null} note   data-model.md 4.2.
 *
 * @typedef {Object} SectionList
 * @property {{ id: string, title: string, version: number, url: string|null }} page
 * @property {Array<{ index: number, label: string, level: number, isEmpty: boolean }>} sections
 * @property {number} maxSections
 * @property {boolean} truncated     true when the page has more than 300 sections.
 */
```

**No hash leaves the server.** The UI has no use for one.

`note` follows `data-model.md` 4.2 and comes from the data, not from the latest verdict: `null` when `path` equals `pinnedPath`. `renamed` when both have the same length and differ only in the last element, with `to` the last element of `path`. Otherwise `moved`, with `to` the path joined by ` > `. When titles are redacted, `to` is `null`.

`isEmpty` is `hashSection(section) === EMPTY_HASH`.

---

## 9. Pin use cases (slice A)

File `src/core/pin-service.js`. Every function takes the trusted context first and the dependencies last:

```js
/**
 * @typedef {{ accountId: string, issueId: string, issueKey: string }} IssueContext
 * @typedef {{ pinRepo: PinRepo, confluence: ConfluenceClient, jira: JiraClient, clock: Clock }} PinDeps
 *   `confluence` and `jira` here are always the as-user clients.
 */
export async function getPanelState(ctx, deps) {}        // -> PanelState
export async function listSections(ctx, payload, deps) {} // -> SectionList
export async function createPin(ctx, payload, deps) {}    // -> PanelState
export async function acknowledgePin(ctx, payload, deps) {} // -> PanelState
export async function repin(ctx, deps) {}                 // -> PanelState
export async function unpin(ctx, deps) {}                 // -> PanelState
```

`payload` is the value a validator returned, not the raw request.

One shared helper turns a failed `PageResult` into an error: `not-found` to `PAGE_NOT_ACCESSIBLE`, `bad-body` to `PAGE_UNREADABLE`, `rate-limited` to `RATE_LIMITED`, `error` to `UPSTREAM`.

### 9.1 `getPanelState`

1. In parallel: `pinRepo.getView(ctx.issueId)` and `jira.canEditIssue(ctx.issueId)`.
2. No view: return `{ issue, canEdit, limits, page: null, pin: null }`.
3. `confluence.getPage(view.pageId, { withBody: false })`. `ok`: `access: 'ok'` with title, url and version. `not-found`: `access: 'none'`. Anything else: `access: 'unknown'`. **Never throw here**: the panel must still show the flag.
4. Build `PanelPin`. Redact titles unless `access` is `'ok'` ([10.2](#102-b-page-reads-run-as-the-user)).

### 9.2 `listSections`

1. `parsePageRef(payload.pageRef)`. Failure: `PAGE_REF_INVALID` with `details.reason`.
2. `confluence.getPage(pageId)`. Failure: the mapped error.
3. `sectionise(page.doc)` inside `try`. A throw: `PAGE_UNREADABLE`.
4. Return the first 300 sections as `{ index, label: sectionKey(path, occurrence), level, isEmpty }`.

No edit permission is needed: it reads only what the user may already read.

### 9.3 `createPin`

Creates a pin, or replaces the pin the issue already has (`data-model.md` 5.1: a second pin is a re-pin, not a second record).

1. `jira.canEditIssue` false: `FORBIDDEN`.
2. `confluence.getPage(payload.pageId)`. Failure: the mapped error.
3. `page.version !== payload.pageVersion`: `PAGE_CHANGED`.
4. `sectionise(page.doc)`. A throw: `PAGE_UNREADABLE`. Any index that is not below the section count: `VALIDATION` with `field: 'sectionIndexes'`.
5. Sort the indexes ascending. For each, take `path`, `occurrence` and `hashSection(section)`.
6. `buildPinRecord(...)` with `nowIso = clock.now().toISOString()`.
7. `previous = await pinRepo.getView(ctx.issueId)`. Then `pinRepo.savePin(record, { previousPageId: previous ? previous.pageId : null })`.
8. Return `getPanelState(ctx, deps)`.

### 9.4 `acknowledgePin`

`data-model.md` 5.3. Acknowledge does not move the baseline.

1. `view = getView`. None: `NO_PIN`.
2. `canEditIssue` false: `FORBIDDEN`.
3. `confluence.getPage(view.pageId, { withBody: false })` not `ok`: the mapped error. *Reason:* acknowledging means "I have seen this change". A user who cannot open the page has not.
4. `view.state !== 'changed'`: change nothing, go to step 7.
5. `payload.seenVersion !== view.lastCheckedVersion`: `STALE_VIEW`.
6. `pinRepo.saveAcknowledgement(buildAcknowledgedPin(view, ctx.accountId, nowIso))`.
7. Return `getPanelState`.

### 9.5 `repin`

`data-model.md` 5.4: "the issue now depends on the page as it is today". Same page, same sections, new baseline.

1. `view`. None: `NO_PIN`. `canEditIssue` false: `FORBIDDEN`.
2. `confluence.getPage(view.pageId)`. Failure: the mapped error.
3. `verdicts = comparePage(null, page.doc, toEngineInput(view))`. A throw: `PAGE_UNREADABLE`.
4. If any verdict is `removed`: `SECTION_GONE`, with `details.missing` the labels `sectionKey(path, occurrence)` of those sections. The user can read the page, so the labels may be shown.
5. Otherwise build the new sections from the verdicts: same `pinId`, `path = newPath`, `occurrence = newOccurrence`, `hash = newHash`.
6. `buildPinRecord(...)` with `pageVersion = page.version`. `pinRepo.savePin(record, { previousPageId: view.pageId })`.
7. Return `getPanelState`.

*Why `comparePage` and not a lookup by path:* the stored path may be older than the page when an event has not arrived yet. The engine follows a rename or a move, so the new baseline lands on the right section.

To pin different sections or another page, the user goes through the pin form again, which calls `createPin`.

### 9.6 `unpin`

1. `view`. None: return `getPanelState` (already unpinned is success).
2. `canEditIssue` false: `FORBIDDEN`.
3. `pinRepo.deletePin(view.issueId, view.pageId)`. Return `getPanelState`.

No page access is needed to remove a pin.

---

## 10. Security decisions

### 10.1 (a) The issue comes from the context

Every issue panel resolver calls `readIssueContext(request.context)` and uses only that issue id. The byline resolver calls `readPageContext`. No resolver reads an issue id or a byline page id from `payload`. *Reason:* `context` cannot be altered by the browser, `payload` can (F16). Otherwise any user could read or delete the pin of an issue they cannot see by sending its id.

Because one function serves three modules, a byline user's browser can call `getPanel`. It fails with `WRONG_CONTEXT`, because that context has no `extension.issue`. The check is on the presence and format of the id, not on a module type string.

### 10.2 (b) Page reads run as the user

| Call | Runs as | Why |
|---|---|---|
| `listSections`, `createPin`, `repin`, `checkNow`, `acknowledge`, `getPanel` | The user (`api.asUser()`) | Confluence applies that user's permissions. A Jira user cannot list the sections of a page they cannot open |
| The trigger | The app (`api.asApp()`) | No user is present |
| `canEditIssue`, `getVisibleIssues` | The user | Jira applies that user's permissions |

**What a user without page access sees for an existing pin.** Stored heading titles are page text. So when `getPanel` cannot confirm access (`page.access` is `none` or `unknown`):

- Shown: that a pin exists, the page id, the state (flag or not), the verdict per section, all version numbers, who pinned.
- **Hidden:** every heading title. Sections are labelled `Section 1`, `Section 2`, ... and rename or move notes carry no title. The page title and link are absent.
- Allowed: Remove pin (with edit permission). Refused with `PAGE_NOT_ACCESSIBLE`: Acknowledge, Re-pin, Check now, and pinning that page.

*Cost:* one small Confluence call on each panel load. *Residual disclosure:* that the issue depends on page number N and whether that page changed. That is accepted and goes in the privacy note.

`unknown` is treated like `none`. When in doubt, hide.

### 10.3 Who may change a pin

Changing actions (`createPin`, `acknowledge`, `repin`, `unpin`) need `EDIT_ISSUES` on the issue, asked of Jira as the user (F13). `canEditIssue` answers `false` on any error. *Reason:* Jira itself lets only editors add the panel (F6), and a viewer should not be able to delete a teammate's pin.

### 10.4 (c) Every payload field is validated

See [8.4](#84-validation). The section cap of 20 is contract open question 12. Unknown payload keys are rejected.

### 10.5 The byline and the overview

- The byline lists an issue only if Jira, asked as the viewer, returns it (F14). Others are counted as `hidden`. If Jira cannot be asked, the byline shows counts and no issue.
- The byline shows section labels. The viewer is looking at that page.
- The overview shows **no** section labels, so it needs no Confluence permission check. It shows the page id.

### 10.6 Other rules

- No token, key or `.env` content is read, logged or stored.
- `route` is used for every REST path, with ids interpolated as template values (F15). Never build a path by string concatenation.
- The app writes nothing to Jira or Confluence. So `selfGenerated` can never be true for a SpecPin action. The handler checks it all the same.

---

## 11. Detection (slice B)

Files `src/core/page-check.js` and `src/core/check-model.js`.

### 11.1 Interfaces

```js
/**
 * @typedef {Object} CheckDeps
 * @property {PinRepo} pinRepo
 * @property {ConfluenceClient} confluence   As-app for the trigger, as-user for Check now.
 * @property {Clock} clock
 * @property {(line: string) => void} log    Receives a finished line. Adapters pass console.log.
 * @property {() => number} [remainingMs]    Milliseconds left in this invocation. Trigger only.
 * @property {boolean} [devDiagnostics]      true only in the DEVELOPMENT environment. Trigger only.
 */

/**
 * The trigger's work. Never throws.
 * @param {Object} event  The avi:confluence:updated:page payload, as received.
 * @param {CheckDeps} deps
 * @returns {Promise<TriggerSummary>}
 */
export async function handlePageUpdated(event, deps) {}

/**
 * Check one issue's pin against the current page version. Used by the checkNow resolver.
 * @param {string} issueId
 * @param {CheckDeps} deps
 * @returns {Promise<{ outcome: 'checked'|'up-to-date'|'no-pin'|'page-not-accessible'|
 *                     'page-unreadable'|'rules-changed'|'rate-limited'|'failed', version: number|null }>}
 */
export async function checkIssueNow(issueId, deps) {}

/**
 * @typedef {Object} TriggerSummary
 * @property {'ignored'|'no-pins'|'up-to-date'|'page-unreadable'|'checked'|'retry'} outcome
 * @property {string|null} reason        For 'ignored' and 'retry'. See 11.4.
 * @property {string|null} pageId
 * @property {number|null} version
 * @property {number} pins               Pins found for the page.
 * @property {number} checked            Check records saved with a verdict.
 * @property {number} flagged            Of those, how many are in state 'changed' afterwards.
 * @property {number} skipped            Already at this version or newer, or needsRepin.
 * @property {number} failed             Engine or storage failures.
 * @property {number|null} retryAfterSeconds   For 'retry'.
 */
```

### 11.2 Building a check record

`src/core/check-model.js`, pure:

```js
/**
 * data-model.md 5.2 step 6, written as a new CheckRecord.
 * @param {PinView} view                 The pin as it was before this check.
 * @param {PinVerdict[]} verdicts        From comparePage, one per section of the view.
 * @param {number} version               The page version that was compared.
 * @param {string} nowIso
 * @returns {CheckRecord}                pinnedAt copied from the view. lastError null.
 */
export function buildCheckRecord(view, verdicts, version, nowIso) {}

/**
 * A check that could not be done. Keeps the view's observations and lastCheckedVersion.
 * @param {PinView} view
 * @param {string} code                  One of the codes in 11.4.
 * @param {number} version               The version that could not be checked.
 * @param {string} nowIso
 * @returns {CheckRecord}                lastError = { code, version, at: nowIso }
 */
export function buildErrorCheck(view, code, version, nowIso) {}

/** State after a check, from the section fields alone. Same rule as 6.3. */
export function stateOf(view, check) {}
```

For each section of the view, matched to its verdict by `pinId`:

- `verdict = v.verdict`, `currentHash = v.newHash`.
- If the verdict is not `removed`: `path = v.newPath`, `occurrence = v.newOccurrence`. If it is `removed`: keep the view's `path` and `occurrence`, so a section restored later at that place is found again.
- `sinceVersion`: the view's value when both `verdict` and `currentHash` are unchanged from the view. Otherwise `version`.

`stateOf` exists so the trigger can count `flagged` for its log line. It applies the rule in 6.3 to the new sections and the view's `acknowledgedHash` values. It is three lines. It is repeated here, not imported from slice A, so the slices stay independent. The integration test ([17.4](#174-integration-test-b)) checks the two agree.

### 11.3 `handlePageUpdated`, step by step

1. **Read the event.** `pageId = String(event.content.id)`, `version = event.content.version.number`. If the page id fails the id rule or the version is not a positive integer: `ignored`, reason `bad-event`.
2. **Self.** `event.selfGenerated === true`: `ignored`, reason `self`. *Reason:* the `ignoreSelf` filter does not work for Confluence events.
3. **Cheap exit.** `pinRepo.listViewsForPage(pageId)`. No views: `no-pins`. **At this point the function has made one storage listing and no REST call.** Most page edits on a site end here.
4. **Who needs this version.** A view is *due* when `!view.needsRepin` and `version > view.lastCheckedVersion`. Count the others as `skipped`. No view due: `up-to-date`. This covers duplicate events and events that arrive out of order, still with no REST call.
5. **Fetch once, the latest page.** `confluence.getPage(pageId)` with no version. The event is a hint, not the version to read: two handlers at once, or a late event, then compute the same answer for the latest page, and a lost newer event is covered. Save checks at `page.version`; views with `page.version <= lastCheckedVersion` are skipped. One call for the page, not one per issue. If the result is not `ok`, follow the matching row of [11.4](#114-what-can-go-wrong-and-what-happens) and finish. Steps 6 to 8 need a page. **If `page.version` is lower than the event's version** (Confluence served a stale latest), steps 6 to 8 still run for the views that are due at `page.version`, then the outcome is `retry`, reason `page-behind-event`, `retryAfterSeconds: 30`, never `up-to-date`. When `retryCount >= 4`, re-list the views and save `PAGE_FETCH_FAILED` (version = the event's) for those with `lastCheckedVersion` below the event's version; outcome `page-unreadable`. Whether Confluence can serve a stale latest version is unverified.
6. **Diagnostic.** If `deps.devDiagnostics` and the page was read: log the inventory line ([12](#12-development-diagnostic-adf-inventory-slice-b)).
7. **Each due view, one at a time:**
   1. If `deps.remainingMs` exists and returns less than 4000: stop the loop and finish as `retry`, reason `time-budget`.
   2. `verdicts = comparePage(null, page.doc, engineInput)` inside `try`, where `engineInput` is `view.sections.map(({ pinId, path, occurrence, hash }) => ({ pinId, path, occurrence, hash }))`. A throw: save `buildErrorCheck(view, 'ENGINE_ERROR', ...)`, count `failed`, go on to the next view.
   3. `pinRepo.saveCheck(buildCheckRecord(view, verdicts, version, nowIso))` inside `try`. `'saved'`: count `checked`, and `flagged` when `stateOf` is `changed`. `'stale'` or `'gone'`: count `skipped`. A throw: count `failed` and remember that storage failed.
8. **Finish.** Storage failed for any view: `retry`, reason `storage`, `retryAfterSeconds: 60`. Otherwise `checked`.
9. **Log one line**, whatever the outcome except `no-pins`:

   ```text
   [specpin] page-check {"outcome":"checked","pageId":"98765","version":8,"pins":3,"checked":2,"flagged":1,"skipped":1,"failed":0,"trigger":"edit_page"}
   ```

   For `no-pins`, log nothing. *Reason:* it happens on every page edit on the site.

The whole body is inside one `try`. An unexpected error is logged as `[specpin] page-check-error {"name":"..."}`. Once the event is valid and not self-generated it is returned as `retry`, reason `internal-error`, `retryAfterSeconds: 60`; when `retryCount >= 4` the handler instead tries to save `PAGE_FETCH_FAILED` error checks for the due views. A failed write of an error record is a storage failure (`retry`). The function never throws.

### 11.4 What can go wrong, and what happens

| Situation | Behaviour | Retry? |
|---|---|---|
| `selfGenerated` is true | `ignored` | No |
| Duplicate event | Step 4: not due. `up-to-date` | No |
| Out-of-order event (version at or below `lastCheckedVersion`) | Step 4: not due | No |
| Page has no pins | Step 3: `no-pins`, one storage listing | No |
| Dangling `page:` entry | `listViewsForPage` leaves it out | No |
| Pin with another normaliser version | Skipped. The panel shows `needsRepin` | No |
| Page `not-found` as the app (deleted, restricted, or the app cannot see the space) | For every due view, save `buildErrorCheck(view, 'PAGE_NOT_READABLE', ...)`. Outcome `page-unreadable`. The panel warns that flags may be out of date | No |
| Page `bad-body` | The same, with code `PAGE_BODY_INVALID` | No |
| Page `rate-limited` or `error` | Write nothing. `retry`, reason `confluence`, `retryAfterSeconds` from the result, else 60 | Yes |
| The same, and `event.retryContext.retryCount >= 4` | The platform will not retry again (F11). Save `buildErrorCheck(view, 'PAGE_FETCH_FAILED', ...)` for every due view. Outcome `page-unreadable` | No |
| Page version is lower than the event's version | Check what the served version allows, then `retry`, reason `page-behind-event`, 30 s. On `retryCount >= 4`: `PAGE_FETCH_FAILED` (event version) for views still behind it. Outcome `page-unreadable` | Yes |
| The engine throws for one pin | That pin gets `ENGINE_ERROR`. The other pins are still checked | No: the same input would throw again |
| A storage write fails | Other pins continue. Outcome `retry`. On the retry, pins already saved are not due, so only the failed ones are redone | Yes |
| Less than 4 seconds left | Stop. Outcome `retry`, `retryAfterSeconds: 5`. Remaining pins are still due | Yes |
| The function times out anyway | The platform retries (F11). Pins already saved are not due | Platform |
| Retries are used up | The pin keeps its older `lastCheckedVersion`. The panel shows the page is newer and offers Check now | |

*Why this is safe to run twice:* a check record is a function of the baseline and one page version. Saving it again gives the same record.

*Time limit.* The general limit is 25 seconds (F18). The exact limit for a product event function is not documented (21), so the code does not hard-code one: it asks the platform how long is left (F17).

### 11.5 `checkIssueNow`

1. `view = pinRepo.getView(issueId)`. None: `no-pin`.
2. `view.needsRepin`: `rules-changed`.
3. `confluence.getPage(view.pageId)`, the current version. `not-found`: `page-not-accessible`. `bad-body`: `page-unreadable`. `rate-limited` or `error`: `rate-limited`.
4. `page.version <= view.lastCheckedVersion` and `view.lastError === null`: `up-to-date`.
5. `comparePage` inside `try`. A throw: `page-unreadable`.
6. `saveCheck(buildCheckRecord(view, verdicts, page.version, nowIso))`. A throw: `failed`. Any return value: `checked`.

It writes no error check. The user sees the error directly.

---

## 12. Development diagnostic: ADF inventory (slice B)

**Why it exists.** The 12 fixtures were written by hand from the published schema. Nobody has yet compared them with what Confluence really sends (contract section 13). This prints the *shape* of a real page so the team can.

File `src/core/adf-inventory.js`, pure:

```js
/** Node types the engine's rules name (contract 5.3), plus the four it handles structurally. */
export const KNOWN_NODE_TYPES = [ /* see below */ ];
/** Mark types the contract names: 'strike' is read, the rest are ignored on purpose (5.4). */
export const KNOWN_MARK_TYPES = [ /* see below */ ];
/** Per node type, the attribute names the contract lists as read or as ignored (5.3). */
export const KNOWN_ATTRS = { /* see below */ };

/**
 * Count what an ADF document is made of. Reads type names and attribute NAMES only.
 * Never reads `text`, never reads an attribute VALUE, never recurses into attrs.
 * @param {Object} adfDoc
 * @returns {{
 *   nodes: number, maxDepth: number,
 *   nodeTypes: Object<string, number>,        type -> count
 *   markTypes: Object<string, number>,
 *   attrNames: Object<string, string[]>,      node type -> sorted attribute names seen
 *   markAttrNames: Object<string, string[]>,
 *   unknownNodeTypes: string[],               seen, not in KNOWN_NODE_TYPES
 *   unknownMarkTypes: string[],
 *   unlistedAttrs: Object<string, string[]>,  node type -> names seen, not in KNOWN_ATTRS
 *   invalidNames: number                      names dropped by the safety rule below
 * }}
 */
export function inventoryAdf(adfDoc) {}

/** The one log line. @returns {string} */
export function formatInventoryLine(pageId, version, inventory) {}
```

- `KNOWN_NODE_TYPES`: every type in the two tables of contract 5.3 (`text`, `hardBreak`, `mention`, `date`, `status`, `emoji`, `inlineCard`, `inlineExtension`, `mediaInline`, `placeholder`, `paragraph`, `heading`, `codeBlock`, `caption`, `decisionItem`, `taskItem`, `blockTaskItem`, `bulletList`, `orderedList`, `listItem`, `taskList`, `decisionList`, `blockquote`, `panel`, `layoutSection`, `layoutColumn`, `mediaGroup`, `mediaSingle`, `bodiedSyncBlock`, `expand`, `nestedExpand`, `table`, `extension`, `bodiedExtension`, `media`, `blockCard`, `embedCard`, `syncBlock`, `rule`), plus `doc`, `tableRow`, `tableHeader`, `tableCell`.
- `KNOWN_MARK_TYPES`: `strike`, `strong`, `em`, `underline`, `code`, `subsup`, `textColor`, `backgroundColor`, `border`, `fontSize`, `alignment`, `indentation`, `breakout`, `link`, `annotation`.
- `KNOWN_ATTRS`: for each node type, the attributes in the "Contributes" and "Ignored" columns of contract 5.3. `localId` is known on every type.

**The list is a copy.** The engine does not export its allow-list and must not be edited. A copy can drift, so slice B writes this drift test: for every type in `KNOWN_NODE_TYPES` except the four structural ones, `normalise({ body: [{ type }] })` must **not** contain `⟦node:`. For a made-up type it **must**. If the engine learns a type the list lacks, or the list names a type the engine does not know, the test fails. Exporting the allow-list from the engine would be cleaner and is a suggestion for the team (section 20, D17).

**Safety rule.** A type or attribute name is recorded only if it matches `^[A-Za-z][A-Za-z0-9_]{0,39}$`. Anything else adds 1 to `invalidNames`. At most 100 distinct names per map. *Reason:* a name comes from the document. This stops page content from reaching the log through an odd `type` value.

**The line**, written by `handlePageUpdated` step 6 only when `devDiagnostics` is true:

```text
[specpin] adf-inventory {"pageId":"98765","version":8,"nodes":214,"maxDepth":7,"nodeTypes":{...},"markTypes":{...},"attrNames":{...},"markAttrNames":{...},"unknownNodeTypes":["..."],"unknownMarkTypes":[],"unlistedAttrs":{...},"invalidNames":0}
```

`inventoryAdf` never throws. For a value that is not a document it returns zero counts.

---

## 13. Read models for the byline and the overview (slice B)

File `src/core/page-summary.js`.

### 13.1 `getPageSummary`

```js
/**
 * @param {string} pageId   From readPageContext. Never from the payload.
 * @param {{ pinRepo: PinRepo, jira: JiraClient }} deps   jira is the as-user client.
 * @returns {Promise<PageSummary>}
 *
 * @typedef {Object} PageSummary
 * @property {string} pageId
 * @property {number} pinned         Pins on this page, visible to the viewer or not.
 * @property {number} flagged        Of those, state 'changed'.
 * @property {number} acknowledged   Of those, state 'acknowledged'.
 * @property {boolean} jiraAvailable
 * @property {number} hidden         Pins whose issue the viewer may not see.
 * @property {boolean} truncated
 * @property {Array<{ issueId: string, issueKey: string, summary: string,
 *                    state: 'current'|'changed'|'acknowledged',
 *                    flaggedSections: string[], lastCheckedVersion: number }>} issues
 */
export async function getPageSummary(pageId, deps) {}
```

1. `pinRepo.listViewsForPage(pageId)`. No views: all counts 0, `issues: []`, `jiraAvailable: true`.
2. `jira.getVisibleIssues(ids)`. Not available: `jiraAvailable: false`, `issues: []`, `hidden: 0`. The counts are still returned.
3. One entry per view whose issue Jira returned. `issueKey` and `summary` come from Jira, not from storage. `flaggedSections` is `sectionKey(path, occurrence)` for each section that is flagged and not acknowledged.
4. Order: `changed`, then `acknowledged`, then `current`. Within each, by `issueKey`.

### 13.2 `listFlagged`

```js
/**
 * @param {{ pinRepo: PinRepo, jira: JiraClient }} deps
 * @param {{ maxItems?: number }} [options]   Default 200.
 * @returns {Promise<FlaggedList>}
 *
 * @typedef {Object} FlaggedList
 * @property {number} total          Pins in state 'changed' or 'acknowledged' among those scanned.
 * @property {boolean} jiraAvailable
 * @property {number} hidden
 * @property {boolean} truncated     The scan stopped at maxItems pins.
 * @property {Array<{ issueId: string, issueKey: string, summary: string,
 *                    state: 'changed'|'acknowledged', pageId: string,
 *                    changedInVersion: number|null, lastCheckedVersion: number }>} items
 */
export async function listFlagged(deps, options) {}
```

`pinRepo.listAllViews`, keep states `changed` and `acknowledged`, filter through `getVisibleIssues`, order `changed` first then by `issueKey`. No section label is returned.

---

## 14. Forge adapters and wiring

These are the only files that import `@forge/*`. Keep each under about 60 lines.

### 14.1 `src/adapters/kvs-storage.js` (A)

```js
import { kvs, WhereConditions } from '@forge/kvs';
/** @returns {KeyValueStore} */
export function createKvsStorage() {}
```

- `get`, `set`, `delete`: straight calls.
- `listByPrefix`: loop `kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(20)`, adding `.cursor(nextCursor)` from the second page on, until `nextCursor` is absent or `maxItems` is reached. *Why 20:* it is inside both documented maximums (F3). The cursor lives only in the loop.
- `transact`: start with `kvs.transact()`, add `.set(key, value)` or `.delete(key)` per operation, then `.execute()`.

### 14.2 Confluence client (B)

`src/core/confluence-page.js`, pure and unit-tested:

```js
/**
 * Turn the JSON of GET /wiki/api/v2/pages/{id} into PageData.
 * @param {Object} json
 * @param {boolean} withBody
 * @returns {{ ok: true, page: PageData } | { ok: false, reason: 'bad-body' }}
 */
export function parsePageResponse(json, withBody) {}
```

- `id = String(json.id)`, `title = String(json.title ?? '')`, `version = json.version.number`. A missing id or a non-integer version: `bad-body`.
- `url`: `json._links.base + json._links.webui` when both are strings, else `null`.
- With `withBody`: take `json.body.atlas_doc_format.value`. If it is a string, `JSON.parse` it inside `try` (contract 3.5, F12). The result must be an object with `type === 'doc'` and an array `content`. Otherwise `bad-body`.

`src/adapters/confluence-client.js`:

```js
import api, { route } from '@forge/api';
/** @returns {ConfluenceClient} that acts as the current user. Resolvers only. */
export function confluenceAsUser() {}
/** @returns {ConfluenceClient} that acts as the app. Trigger only. */
export function confluenceAsApp() {}
```

Paths, each written as its own `route` template so no query string is built by hand:

```js
route`/wiki/api/v2/pages/${pageId}`                                              // no body
route`/wiki/api/v2/pages/${pageId}?body-format=atlas_doc_format`                 // current version
route`/wiki/api/v2/pages/${pageId}?body-format=atlas_doc_format&version=${version}`
```

Send `headers: { Accept: 'application/json' }`. Map the status as in [4.2](#42-confluence-confluenceclient). Never put response text into a result or a log.

### 14.3 `src/adapters/jira-client.js` (B)

```js
import api, { route } from '@forge/api';
/** @returns {JiraClient} that acts as the current user. */
export function jiraAsUser() {}
```

- `canEditIssue`: `GET` ``route`/rest/api/3/mypermissions?issueId=${issueId}&permissions=EDIT_ISSUES` ``. Return `json.permissions.EDIT_ISSUES.havePermission === true`. Any non-200: `false`.
- `getVisibleIssues`: for each chunk of at most 100 ids, `POST` ``route`/rest/api/3/issue/bulkfetch` `` with body `{ issueIdsOrKeys: chunk, fields: ['summary'] }` and header `Content-Type: application/json`. Collect `{ id, key, summary: String(fields.summary ?? '') }`. Any non-200: `{ available: false, issues: [] }`. An empty id list makes no call.

### 14.4 `src/adapters/trigger.js` and `src/index.js` (B)

```js
import { getAppContext } from '@forge/api';
import { InvocationError, InvocationErrorCode } from '@forge/events';
import { handlePageUpdated } from '../core/page-check.js';
import { createPinRepo } from '../core/pin-store.js';
import { createKvsStorage } from './kvs-storage.js';
import { confluenceAsApp } from './confluence-client.js';

/** Forge calls this for every avi:confluence:updated:page event. */
export async function onPageUpdated(event) {
  const appContext = getAppContext(); // F17
  const summary = await handlePageUpdated(event, {
    pinRepo: createPinRepo(createKvsStorage()),
    confluence: confluenceAsApp(),
    clock: { now: () => new Date() },
    log: (line) => console.log(line),
    remainingMs: () => appContext.invocationRemainingTimeInMillis(),
    devDiagnostics: appContext.environmentType === 'DEVELOPMENT',
  });
  if (summary.outcome === 'retry') {
    // F11: a retry is requested by RETURNING this object, not by throwing.
    return new InvocationError({
      retryAfter: summary.retryAfterSeconds ?? 60,
      retryReason: InvocationErrorCode.FUNCTION_RETRY_REQUEST,
      retryData: { pageId: summary.pageId },
    });
  }
  return undefined;
}
```

```js
// src/index.js: the two names the manifest points at.
export { handler } from './adapters/resolvers.js';
export { onPageUpdated } from './adapters/trigger.js';
```

### 14.5 `src/adapters/resolvers.js` (A)

Uses the wrapper from [8.3](#83-the-wrapper). Build the dependencies inside each call, so `asUser()` belongs to that request:

```js
function pinDeps() {
  return {
    pinRepo: createPinRepo(createKvsStorage()),
    confluence: confluenceAsUser(),
    jira: jiraAsUser(),
    clock: { now: () => new Date() },
  };
}

define('getPanel', ({ payload, context }) => {
  validateEmpty(payload);
  return getPanelState(readIssueContext(context), pinDeps());
});

define('checkNow', async ({ payload, context }) => {
  validateEmpty(payload);
  const ctx = readIssueContext(context);
  const deps = pinDeps();
  const result = await checkIssueNow(ctx.issueId, { ...deps, log: (line) => console.log(line) });
  const error = checkOutcomeToError(result);
  if (error) throw error;
  return getPanelState(ctx, deps);
});

define('getPageSummary', ({ payload, context }) => {
  validateEmpty(payload);
  const { pageId } = readPageContext(context);
  return getPageSummary(pageId, pinDeps());
});

define('listFlagged', ({ payload, context }) => {
  validateEmpty(payload);
  readUserContext(context);
  return listFlagged(pinDeps());
});

export const handler = resolver.getDefinitions();
```

The other five follow the `getPanel` pattern with their validator.

---

## 15. Manifest, scopes and packages

### 15.1 `manifest.yml`

```yaml
modules:
  jira:issuePanel:
    - key: specpin-issue-panel
      resource: panel
      resolver:
        function: resolver
      render: native
      title: SpecPin
      icon: https://developer.atlassian.com/platform/forge/images/icons/issue-panel-icon.svg
  jira:globalPage:
    - key: specpin-overview-page
      resource: overview
      resolver:
        function: resolver
      render: native
      title: SpecPin
  confluence:contentBylineItem:
    - key: specpin-page-byline
      resource: byline
      resolver:
        function: resolver
      render: native
      title: SpecPin
      tooltip: Jira issues pinned to this page
  trigger:
    - key: specpin-page-updated
      function: on-page-updated
      events:
        - avi:confluence:updated:page
  function:
    - key: resolver
      handler: index.handler
    - key: on-page-updated
      handler: index.onPageUpdated
resources:
  - key: panel
    path: src/frontend/panel/index.jsx
  - key: byline
    path: src/frontend/byline/index.jsx
  - key: overview
    path: src/frontend/overview/index.jsx
permissions:
  scopes:
    - read:confluence-content.summary
    - read:page:confluence
    - read:jira-work
    - storage:app
```

Keep the `app:` block exactly as it is now (`runtime`, `id`, `compatibility`). Keep a comment above each scope with its line from 15.2.

Notes:

- **No `filter` on the trigger.** `ignoreSelf` does not work for Confluence events.
- **No `timeoutSeconds`.** The documented extension applies to async events and scheduled triggers only (F18).
- **Module keys change** (`specpin-hello-world-issue-panel` to `specpin-issue-panel`, `specpin-checks-page` to `specpin-overview-page`). Panels already added to test issues are tied to the old key and will need adding again. Before any production install is the cheapest time to rename.
- The byline title is static. A live title ("1 flagged") needs `dynamicProperties`, a function that runs on every page view by every viewer. That is a storage read per page view, for all pages on the site. It is left for stage 4.

### 15.2 Scopes: the minimum

| Scope | The call that needs it |
|---|---|
| `read:confluence-content.summary` | Receiving `avi:confluence:updated:page` (F10) |
| `read:page:confluence` | `GET /wiki/api/v2/pages/{id}`, as the user in resolvers and as the app in the trigger (F12) |
| `read:jira-work` | `GET /rest/api/3/mypermissions` and `POST /rest/api/3/issue/bulkfetch`, both as the user (F13, F14) |
| `storage:app` | Every `@forge/kvs` call (F1) |

**Removed: `write:jira-work`.** The spike wrote an issue property. The app writes nothing to Jira.

`storage:app` is a new scope, so the next deploy is a major version and needs `forge install --upgrade` in **both** products. That is a team action, not a builder action.

### 15.3 Packages

Add exactly two, both official: `@forge/kvs` (2.1.4 on npm on 15 December 2026) and `@forge/events` (3.0.12). Run `npm install @forge/kvs @forge/events` from `specpin/`. Nothing else is added. Do not add `"type": "module"` (contract 9.7).

---

## 16. User interface (slice C)

UI Kit only: components from `@forge/react`, `render: native`. No HTML element, no other component library. Hooks (`useState`, `useEffect`) come from `react`, as in the current code.

### 16.1 Files

| File | Contents |
|---|---|
| `src/frontend/shared/api.js` | `call(name, payload)`: wraps `invoke` from `@forge/bridge`. If `invoke` rejects, it resolves to `{ ok: false, error: { code: 'NETWORK', message: 'SpecPin could not reach its backend. Try again.' } }`. So callers handle one shape |
| `src/frontend/shared/view-model.js` | Pure functions, no JSX, no `@forge` import. Unit-tested |
| `src/frontend/panel/index.jsx` | Issue panel |
| `src/frontend/byline/index.jsx` | Byline popup |
| `src/frontend/overview/index.jsx` | Global page |

`view-model.js` exports:

```js
/** @returns {{ text: string, appearance: string, isBold: boolean }} for a PanelSection. */
export function verdictLozenge(section) {}
/** @returns {{ appearance: 'success'|'error'|'information'|'warning', title: string, text: string }} */
export function stateBanner(pin, page) {}
/** @returns {string|null}  'Section renamed to X', 'Section moved to X', or without the name when redacted. */
export function noteText(note) {}
/** @returns {string|null}  The "page is newer" hint, or null. */
export function stalenessText(page, pin) {}
/** @returns {string|null}  Text for pin.lastError, or null. */
export function lastErrorText(lastError) {}
/** Add or remove an index, never beyond max. @returns {{ selected: number[], limitReached: boolean }} */
export function toggleIndex(selected, index, max) {}
/** true when `input` is a URL whose host differs from siteUrl's host. */
export function isOtherSite(input, siteUrl) {}
/** `${siteUrl}/browse/${issueKey}` */
export function issueUrl(siteUrl, issueKey) {}
/** error.message, or a default sentence when it is missing. */
export function errorText(error) {}
```

| Section | Lozenge text | `appearance` | `isBold` |
|---|---|---|---|
| `unchanged` | Unchanged | `success` | false |
| `renamed` | Renamed | `moved` | false |
| `moved` | Moved | `moved` | false |
| `changed`, not acknowledged | Changed | `removed` | true |
| `removed`, not acknowledged | Removed | `removed` | true |
| `changed` or `removed`, acknowledged | Changed (acknowledged) or Removed (acknowledged) | `default` | false |

| `pin.state` | Banner `appearance` | Title |
|---|---|---|
| `current` | `success` | Pinned sections are unchanged |
| `changed` | `error` | A pinned section changed |
| `acknowledged` | `information` | Change acknowledged |

### 16.2 Issue panel

Components used: `Stack`, `Inline`, `Heading`, `Text`, `Label`, `Textfield`, `HelperMessage`, `ErrorMessage`, `Button`, `LoadingButton`, `ButtonGroup`, `Checkbox`, `SectionMessage`, `Lozenge`, `Link`, `Spinner`, `User`.

**On open**

1. Render `Spinner` with `label="Loading SpecPin"`. Call `getPanel`.
2. Failure: `SectionMessage appearance="error"` with `errorText(error)` and a `Button` "Try again" that repeats step 1.
3. `pin === null`: go to **Pin form**. Otherwise go to **Pinned view**.

**Pin form**

4. `Label` "Confluence page", a `Textfield` (placeholder "Paste the page address or id") and a `HelperMessage` "Regular pages only. Live docs are not supported." Read the value in `onChange` from `event.target.value`. If `isOtherSite(value, siteUrl)` (with `siteUrl` from `useProductContext()`, which is `undefined` at first), show `ErrorMessage` "That address is for another site." and disable the next button.
5. `LoadingButton` "Load sections" calls `listSections({ pageRef })`. `isLoading` while it runs. Failure: `ErrorMessage` with `errorText(error)`. The form stays.
6. Success: `Heading size="small"` with the page title, `Text` "Version N", and one `Checkbox` per section with `label` = the section label (add " (empty)" when `isEmpty`), `isChecked` from state, `onChange` reading `event.target.checked`. Update the selection with `toggleIndex`. Nothing is ticked at first.
7. Under the list, `Text` "n of 20 selected". When the limit is reached, unticked boxes are `isDisabled`. If `truncated`, a `SectionMessage appearance="warning"`: "Only the first 300 sections are shown."
8. If `canEdit` is false: `SectionMessage appearance="information"` "You need edit permission on this issue to pin it." and no pin button.
9. `LoadingButton appearance="primary"` "Pin n sections", disabled when n is 0, calls `createPin({ pageId, pageVersion, sectionIndexes })`. On `PAGE_CHANGED`, show the message and a `Button` "Load sections again" (step 5). Other failures: show the message. Success: **Pinned view** with the returned state.
10. When the form was opened from "Change page or sections", a `Button appearance="subtle"` "Cancel" returns to the pinned view.

**Pinned view**

11. `SectionMessage` from `stateBanner(pin, page)`. When `page.access` is not `ok`, or `pin.lastError` is set, or the page is newer than the last check, a `current` state is shown as a warning, never green.
12. A line with the page: `Link` to `page.url` showing `page.title`, opening in a new tab. When `page.access` is not `ok`: `Text` "Confluence page <id>", and a `SectionMessage appearance="warning"`: "The page was not found, or you cannot view it, so section names are hidden."
13. A line of facts: "Pinned at version N by" + `User` with `accountId={pin.pinnedBy}` + "Last checked: version M". When `pin.changedInVersion` is set: "Changed in version K".
14. If `stalenessText(page, pin)` is not null (`page.currentVersion > pin.lastCheckedVersion`): `SectionMessage appearance="information"` with it: "The page is at version X. SpecPin last checked version Y. Page events can take up to 3 minutes."
15. If `pin.lastError`: `SectionMessage appearance="warning"` with `lastErrorText`: "SpecPin could not read version V of the page (deleted, restricted, or Confluence was unavailable). The state below may be out of date."
16. If `pin.needsRepin`: `SectionMessage appearance="warning"`: "SpecPin's comparison rules were updated. Re-pin to keep watching."
17. One row per section, in a `Stack`: `Inline` with a `Lozenge` from `verdictLozenge` and `Text` with `section.label`. When `noteText(section.note)` is not null, a second `Text` line with it and "(pinned as <pinnedLabel>)".
18. Actions in a `ButtonGroup`. Each is a `LoadingButton`. While one runs, all are disabled.

    | Button | Shown when | Calls |
    |---|---|---|
    | Acknowledge | `state === 'changed'`, `canEdit`, `page.access === 'ok'` | `acknowledge({ seenVersion: pin.lastCheckedVersion })` |
    | Re-pin to current version | `canEdit`, `page.access === 'ok'` | `repin()` |
    | Check now | `page.access === 'ok'` | `checkNow()` |
    | Change page or sections | `canEdit` | Opens the **Pin form** (step 4) with Cancel |
    | Remove pin | `canEdit` | Step 20 |

19. After any action: success replaces the whole state with the returned `PanelState`. Failure shows `SectionMessage appearance="error"` with `errorText(error)` above the actions and keeps the old state. On `STALE_VIEW`, also call `getPanel` again. On `SECTION_GONE`, list `error.details.missing` and point at "Change page or sections".
20. **Remove pin** asks first, inline: a `SectionMessage appearance="warning"` "Remove this pin? The baseline is deleted." with `Button appearance="danger"` "Remove" and `Button appearance="subtle"` "Cancel". "Remove" calls `unpin()`. Success goes to the **Pin form**.

### 16.3 Byline popup

Components: `Stack`, `Inline`, `Heading`, `Text`, `Lozenge`, `Link`, `SectionMessage`, `Spinner`, `Button`.

1. `Spinner`, then `getPageSummary()`.
2. Failure: `SectionMessage appearance="error"` and "Try again".
3. `pinned === 0`: `Text` "No Jira issue is pinned to this page."
4. Otherwise `Heading size="small"`: "n issues pinned, m flagged".
5. One row per issue: `Link` (to `issueUrl(siteUrl, issueKey)`, new tab) showing the key, `Text` with the summary, a `Lozenge` for the state (`changed`: "Changed", `removed`, bold. `acknowledged`: "Acknowledged", `default`. `current`: "Unchanged", `success`). For a `changed` issue, a `Text` line "Changed: " + `flaggedSections` joined by ", ".
6. `hidden > 0`: `Text` "k more issues that you cannot view."
7. `jiraAvailable === false`: `SectionMessage appearance="information"`: "Jira could not be reached, so issues are not listed."
8. `Text size="small"`: "Flags follow page updates by up to 3 minutes."

### 16.4 Overview page

Components: `Stack`, `Heading`, `Text`, `DynamicTable`, `Lozenge`, `Link`, `SectionMessage`, `Spinner`, `EmptyState`, `Button`.

1. `Spinner`, then `listFlagged()`.
2. Failure: error message and "Try again".
3. No items and `jiraAvailable`: `EmptyState header="No flagged issues"` with `description` "Issues appear here when a pinned section of their page changes."
4. Otherwise a `DynamicTable` with columns Issue (`Link` to the issue), Summary, State (`Lozenge`), Page id, Changed in version, Last checked version.
5. `hidden > 0`, `truncated` and `jiraAvailable === false` each add one line of `Text`, worded as in the byline.

---

## 17. Tests and the definition of done

Tests use `node:test` and `node:assert/strict`, like the existing tests. No Forge, no network.

### 17.1 Slice A, `test/app/pins/`

- `mergeView`: no check. A usable check. A check with another `pinnedAt` is ignored. A check missing one section. `changedInVersion` for all three states.
- `deriveState`: the `data-model.md` 5.2 cases, including **acknowledged removal** with the `"removed"` sentinel, and a new hash after an acknowledgement going back to `changed`.
- `buildPinRecord`: 0 and 21 sections refused. A 20-section record with long titles is measured with `Buffer.byteLength` (`data-model.md` section 8 asks for this). `PIN_TOO_LARGE`.
- `createPinRepo` on the fake store: the exact keys after `savePin`. `savePin` with another `previousPageId` removes the old index entry. A failed transaction leaves nothing. `deletePin`. `listViewsForPage` counts a dangling entry. Page `12` does not list page `123`'s pins. `saveCheck` returns `gone`, `stale`, `saved`. **`saveAcknowledgement` leaves `check:` alone.**
- The race, as a test: read a view, re-pin (clock advanced), then `saveCheck` with a check built from the old view. Result `gone`, and `getView` shows the new baseline untouched.
- `validate.js`: every rule in 8.4, with a bad value each. `parsePageRef`: a bare id, a `/spaces/KEY/pages/123/Title` URL, an `edit-v2` URL, a `viewpage.action?pageId=` URL, a short link, another scheme, plain words, an id with 20 digits.
- `pin-service.js`: each use case on fakes. `FORBIDDEN` for each changing action. `PAGE_CHANGED`. `SECTION_GONE`. `STALE_VIEW`. Re-pin after a rename lands on the renamed section. **Titles are redacted when Confluence answers `not-found`, and when it answers `error`.** No hash appears anywhere in a `PanelState` (search the JSON for a 64-hex string).
- `errors.js`: every code has a message. `checkOutcomeToError` for every outcome.

### 17.2 Slice B, `test/app/detect/`

- `handlePageUpdated`: self-generated. Bad event. **No pins: exactly one storage listing and zero Confluence calls.** Duplicate and out-of-order events: zero Confluence calls. One fetch for three pins. Each row of 11.4. Engine throw for one pin does not stop the others (pass a pin whose `sections` is malformed, or a fake repo whose view makes `comparePage` throw). Storage failure gives `retry` and the second run only redoes the failed pin. Time budget. `retryCount >= 4`.
- Run acceptance cases 01, 06, 07 and 08 through `handlePageUpdated` with a fake repo and check the saved check record (verdict, `path`, `currentHash`, `sinceVersion`). **Read the fixture files. Do not edit them.**
- Revert: version 2 changed, version 3 restored. `sinceVersion` moves and the verdict returns to `unchanged`.
- `buildCheckRecord`: a removed section keeps its path. `sinceVersion` stays when nothing changed.
- `inventoryAdf`: counts on a fixture. An unknown type is reported. A type name with spaces is dropped and counted. **No text of the fixture appears in the line** (search the output for a sentence from the page). The drift test from section 12.
- `parsePageResponse`: string body, object body, missing body, invalid JSON, not a doc.
- **Log safety:** collect every line passed to `log` across the suite's runs and assert none contains a heading title from the fixture.
- `getPageSummary` and `listFlagged`: hidden issues, Jira unavailable, ordering, no section label in `listFlagged`.

### 17.3 Slice C, `test/app/ui/`

Every function of `view-model.js`: each row of the two tables in 16.1, `toggleIndex` at the limit, `isOtherSite` with a bare id, the same host and another host, `noteText` with and without a name.

### 17.4 Integration test (B)

`test/app/integration.test.js` joins the real slice A and slice B code on fakes for storage, Confluence, Jira and the clock: pin sections of the fixture page with `createPin`, run `handlePageUpdated` with case 01's `after` document as version 2, and check that `getPanelState` reports `changed` for the right section only. Then acknowledge, run a third version with another edit to the same section, and expect `changed` again. Then re-pin and expect `current`.

Load slice A with a dynamic `import()`. If it is not there yet, mark the test `todo`, unless `SPECPIN_STRICT=1`, in which case fail. This is the same allowance the acceptance runner uses.

### 17.5 Manual click-through (written by C)

UI Kit cannot be unit-tested. C adds a numbered list to `docs/testing.md` that a person follows on the development site: pin, edit a pinned section, wait for the flag, acknowledge, edit again, re-pin, bold-only edit (no flag), rename a heading (note, no flag), remove, the byline on the page, the overview, and the panel as a user who cannot view the page.

### 17.6 Done means

1. `SPECPIN_STRICT=1 npm test` passes from `specpin/`, including the existing 166 tests.
2. `npm run lint` and `forge lint` report no issue.
3. `git diff --stat` shows no change under `src/engine/` or `test/acceptance/`.
4. `grep -r "@forge" src/core` finds nothing.
5. `src/spike.js`, `src/resolvers/` and `src/frontend/index.jsx` are gone, and nothing mentions `runSpike`.
6. The manifest has the four scopes in 15.2 and no `webtrigger`, `external`, `remote` or `endpoint`.

Builders do not deploy. Items 1 to 6 are all a builder can prove. Section 18 is for the team.

---

## 18. Checks the team must run on the first deploy

Nothing below can be proven without a deploy. Run them in this order. The first three can each stop the design.

| No. | Check | How | If it fails |
|---|---|---|---|
| 1 | **Storage written from the Jira panel is readable in the Confluence trigger.** The documentation says app data is not shared "between separate Atlassian apps" and does not say what one app with `compatibility` does | Pin an issue, edit the page, read `forge logs`. The `page-check` line must show `pins` of 1 or more | Stop. The design needs one store. Fall back to a Confluence content property per page plus a Jira issue property per issue, which needs write scopes and a new decision |
| 2 | **`api.asUser().requestConfluence` works in a Jira issue panel resolver** | Load sections for a page in the panel. Expect a consent prompt once, then sections | The seam makes this a one-line change: `confluenceAsUser` could return the as-app client. That gives up 10.2, so the team decides, not a builder |
| 3 | **`api.asUser().requestJira` works in the Confluence byline resolver** | Open the byline on a pinned page | The byline already degrades to counts only (`jiraAvailable: false`) |
| 4 | The consent prompt appears, and the panel recovers after "Allow" | First use by a second user | Check that the wrapper in 8.3 rethrows |
| 5 | The bundle builds: imports with `.js` extensions, `node:crypto`, `@forge/kvs` on `nodejs24.x` | `forge deploy -e development` | Contract section 13 already lists these |
| 6 | `body.atlas_doc_format.value` arrives as a string | The `adf-inventory` line appears with a node count above 0 | `parsePageResponse` already accepts an object |
| 7 | The inventory line | Edit a page with a table, a macro, a status, a mention and a layout. Compare `unknownNodeTypes` and `unlistedAttrs` with contract 5.3 | Report to the team. Do not change the engine without a contract change |
| 8 | Real time limit of the trigger | Temporarily log `remainingMs()` at the start | Adjust the 4000 ms margin |
| 9 | Byline context has `extension.content.id` | Open the byline. `WRONG_CONTEXT` means it does not | Fix `readPageContext` |
| 10 | Query page size | Pin 25 issues to one page | `listByPrefix` already pages at 20 |
| 11 | A read sees a write at once | Pin, then reload the panel immediately | If not, the panel may show "not pinned" for a moment. Note it |
| 12 | Scope upgrade | `forge install --upgrade` for Jira and for Confluence | |

---

## 19. Differences from data-model.md

Slice A updates `data-model.md` and `docs/architecture.md` to match, in the same pull request.

| No. | `data-model.md` says | Stage 3 does | Why |
|---|---|---|---|
| 1 | One record, `pin:<issueId>`, holds baseline and verdicts | Two records: `pin:` (baseline, acknowledgement) and `check:` (observations) | Section 9's race. Its first fix is impossible (F5). This is its second |
| 2 | `state`, `changedInVersion`, `lastCheckedVersion` are stored in the pin record | `state` and `changedInVersion` are computed on read. `lastCheckedVersion` is in `check:` | No stored state for two writers to fight over |
| 3 | A section has one `occurrence` | `pinnedOccurrence` (at pin time, in `pin:`) and `occurrence` (now, in `check:`) | The pin-time value is needed to describe what was pinned |
| 4 | `changedInVersion`: the version in which the flag was first raised, kept while the state stays `changed` | The smallest `sinceVersion` among unacknowledged flagged sections | Follows from 2. It differs in one case: a section changed in version 8 and again in version 10, with no acknowledgement between, reports 10, not 8 |
| 5 | Create writes `page:` then `pin:` as two writes, or a transaction "if the API fits" | One transaction | The API is verified (F4) |
| 6 | 5.2 step 3 skips when `V < lastCheckedVersion` | Skips when `V <= lastCheckedVersion` | A repeat gives the same record, so skipping saves a REST call. A repeat still runs when the last attempt failed, because a failure does not advance `lastCheckedVersion` |
| 7 | Section 6: on a normaliser version mismatch, fetch the pinned version and recompute | Not built. The pin is not compared, the panel says "Re-pin" | `NORMALISER_VERSION` is 1 and no pin exists yet. The safe half of the rule (never compare old hashes) is kept |
| 8 | 5.4 step 2: on re-pin, ask the person to choose again for a removed section | Re-pin fails with `SECTION_GONE`. The person uses "Change page or sections" | One form, not two |
| 9 | `issueKey` is refreshed when the panel opens | Rewritten on every user write. The panel shows the key from the context | No write on a read |
| 10 | New field | `sections[].sinceVersion`, `checkedAt`, `lastError` in `check:` | A failed check must be visible. A flag should say when |

---

## 20. Decisions taken by default

Each can be overruled by the team. Overruling means changing this document first.

| No. | Decision | Source |
|---|---|---|
| D1 | **One page per issue.** Pinning again replaces the pin | Contract open question 6 |
| D2 | **A pin on a section covers its sub-sections.** An edit below a pinned parent flags the parent | Contract open question 1 |
| D3 | **A renamed or moved heading does not flag.** The panel shows a quiet note and the stored path follows the section | Contract open question 5 |
| D4 | At most **20 sections** per pin | Contract open question 12 |
| D5 | **No Jira issue property mirror.** Storage is the only place state lives | Contract open question 7 |
| D6 | **Acknowledge keeps the baseline** and remembers the hash seen. A removed section can be acknowledged, using the `"removed"` sentinel | Contract open question 9, `data-model.md` open question 1 |
| D7 | Only the **last acknowledgement** is kept | `data-model.md` open question 3 |
| D8 | Acknowledge changes nothing in Jira itself | `data-model.md` open question 2 |
| D9 | The pin record is **split by writer** into `pin:` and `check:` | Section 5.3 |
| D10 | Changing a pin needs **edit permission on the issue**. Viewing needs nothing more than seeing the panel | Section 10.3 |
| D11 | A user who cannot view the page sees the pin's **state but no heading title** | Section 10.2 |
| D12 | The byline lists only issues the viewer may see. The overview shows no section names | Section 10.5 |
| D13 | The browser sends **section indexes**, never heading paths | Section 8.4 |
| D14 | **Check now** is built | Section 1 |
| D15 | The global page becomes a **flagged issues overview**, first to cut | Section 1 |
| D16 | The trigger **asks for a retry** on rate limits, storage failures and a short time budget, using `@forge/events` | Section 11.4 |
| D17 | The diagnostic keeps **its own copy** of the engine's known types, guarded by a drift test. Suggestion for later: export the list from the engine | Section 12 |
| D18 | The byline title is **static**. No `dynamicProperties` | Section 15.1 |
| D19 | **Trashed and deleted page events are not subscribed.** They need `write:confluence-content`. No event is sent when a page is trashed or deleted, so there is **no next check**. The panel instead refuses to show green: when the as-user read finds the page missing, or `lastError` is set, or the page is newer than the last check, `stateBanner(pin, page)` shows a warning. Open for the team: (a) ask once as the app with `withBody: false` and record `PAGE_NOT_READABLE`, (b) subscribe to `avi:confluence:trashed:page` and accept the write scope | F10 |
| D20 | **Live docs are not supported.** They do not send `updated:page`. The pin form says so | F10 |
| D21 | Normaliser recompute is **not built** | Section 19, row 7 |
| D22 | Module keys are renamed | Section 15.1 |
| D23 | Each slice keeps its own test fakes | Section 3.3 |

---

## 21. Unverified

Nothing below was confirmed. Treat each line as an assumption.

**Could stop the design (section 18, checks 1 to 3)**

- Whether KVS data written in a Jira module is readable in a function run by a Confluence event, in one app with `compatibility`. The documentation covers data residency for such apps and says nothing on this.
- Whether `api.asUser()` can call the *other* product's REST API from a resolver, in both directions. The fetch API page does not mention cross-product use.
- Whether the consent prompt is raised as the documentation describes when the error comes out of a UI Kit resolver.

**Forge**

- The time limit of a function called by a product event trigger. The limits page has a general 25 second row and no row for triggers.
- Whether an exception thrown by a trigger function is retried. The page describes only a returned `InvocationError` and platform errors.
- What isolation KVS transactions give against a concurrent single write, and whether a read sees an earlier write at once.
- Whether `getAppContext().environmentType` is exactly `DEVELOPMENT` on the development environment. The page gives it as an example value.
- Whether the bundler accepts `.js` extensions in imports and whether `node:crypto` is present (already listed in contract 13).
- The `jira:globalPage` documentation page was not fetched. Its properties here come from the installed manifest schema.
- `forge lint` was not run on the new manifest. It was validated against the installed JSON schema. Running `forge lint` outside `specpin/` needs the app lookup, so it was not done.
- The exact prop names of `Link` (`href`, `openNewTab`) and `User` (`accountId`). The components are exported, but their documentation pages could not be fetched. Check <https://developer.atlassian.com/platform/forge/ui-kit/components/link/> and <https://developer.atlassian.com/platform/forge/ui-kit/components/user/> before use.
- Whether `SectionMessage`, `Lozenge` and `Button` accept every `appearance` value named in section 16. `Lozenge` values were read from the installed types. `SectionMessage` and `Button` values were not.
- Whether renaming a `jira:issuePanel` module key removes panels already added to issues.
- Whether the external `icon` URL of the issue panel affects "Runs on Atlassian". It is unchanged from the deployed manifest.

**Confluence and Jira**

- The shapes of Confluence page addresses used by `parsePageRef` (`/spaces/KEY/pages/<id>/...`, `/pages/edit-v2/<id>`, `viewpage.action?pageId=`, `/wiki/x/...`). They are observed, not documented.
- That `_links.webui` is present on the page response. The OpenAPI file confirms `_links.base`. If it is absent, `url` is `null` and the panel shows the page id.
- That `${siteUrl}/browse/${issueKey}` opens an issue. It is the usual shape, not checked in documentation.
- Whether `GET /pages/{id}` as the app returns 404 for a page under a view restriction. If the app can read restricted pages, nothing breaks. If it cannot, such pins show "could not read".
- Whether `mypermissions` answers per issue for team-managed projects in the same way.
- The values `updateTrigger` can take. The handler logs it and does not branch on it.
- Whether a page edit that changes only an inline comment sends the event (already in contract 13).
- Everything in contract section 13 and `data-model.md` section 9 that is not listed as verified in section 2 above.

---

## 22. Sources checked

All read on 15 December 2026.

| What | Where |
|---|---|
| KVS package, scope, basic use | <https://developer.atlassian.com/platform/forge/runtime-reference/storage-api-basic/> |
| KVS `get`, `set`, `delete`, `keyPolicy` | <https://developer.atlassian.com/platform/forge/storage-reference/kvs-api/> |
| KVS query | <https://developer.atlassian.com/platform/forge/runtime-reference/storage-api-query/> |
| KVS transactions | <https://developer.atlassian.com/platform/forge/storage-reference/kvs-transactions/> |
| Legacy storage status | <https://developer.atlassian.com/platform/forge/storage-reference/kvs-migration-from-legacy/> |
| KVS limits | <https://developer.atlassian.com/platform/forge/limits-kvs-ce/> (as cited in `data-model.md`) |
| Issue panel module | <https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-issue-panel/> |
| Byline module | <https://developer.atlassian.com/platform/forge/manifest-reference/modules/confluence-content-byline-item/> |
| Trigger module | <https://developer.atlassian.com/platform/forge/manifest-reference/modules/trigger/> |
| Confluence events | <https://developer.atlassian.com/platform/forge/events-reference/confluence/> |
| Product events, retries | <https://developer.atlassian.com/platform/forge/events-reference/product_events/> |
| Invocation limits | <https://developer.atlassian.com/platform/forge/limits-invocation/> |
| Resolver and context | <https://developer.atlassian.com/platform/forge/runtime-reference/custom-ui-resolver/> |
| Context security | <https://developer.atlassian.com/platform/forge/app-context-security/> |
| `requestConfluence`, `asUser`, `route` | <https://developer.atlassian.com/platform/forge/apis-reference/fetch-api-product.requestconfluence/> |
| `getAppContext` | <https://developer.atlassian.com/platform/forge/runtime-reference/app-context-api/> |
| App compatibility | <https://developer.atlassian.com/platform/forge/app-compatibility>, <https://developer.atlassian.com/platform/forge/build-an-app-compatible-with-confluence-and-jira/> |
| UI Kit components, `Checkbox` | <https://developer.atlassian.com/platform/forge/ui-kit/components/>, <https://developer.atlassian.com/platform/forge/ui-kit/components/checkbox/> |
| `useProductContext` | <https://developer.atlassian.com/platform/forge/ui-kit/hooks/use-product-context/> |
| Confluence REST v2, Get page by id | <https://dac-static.atlassian.com/cloud/confluence/openapi-v2.v3.json> |
| Jira REST v3, my permissions and bulk fetch | <https://developer.atlassian.com/cloud/jira/platform/swagger-v3.v3.json> |
| Installed packages | `@forge/api` 8.6.0, `@forge/react` 12.6.1-next.2, `@forge/bridge` 7.5.0-next.7, `@forge/resolver` 2.0.2, `@forge/manifest` 13.10.0 in `specpin/node_modules` |
| Published packages | `@forge/kvs` 2.1.4 and `@forge/events` 3.0.12 type files from the npm registry |
| Baseline | `SPECPIN_STRICT=1 npm test`: 166 passing. `forge lint` 16.1.0 on the current manifest: no issues |
