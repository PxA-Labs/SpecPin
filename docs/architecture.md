# Architecture

> **Status (stage 4 in progress):** the stage 3 app (pins, page-updated trigger, issue panel, byline, overview) was deployed to the team's development site and its loop was verified there on 15 December 2026 (see [Verified so far](#verified-so-far)). Stage 4 adds sample data, a Rovo agent and hardening. That code is written, **not yet run on a real site**, and is listed in the table below as such. The engine passes 12 of 12 acceptance cases. [`contracts/stage-4.md`](contracts/stage-4.md) governs stage 4. Update this document when the design changes.

## Goals

- Tell the assignee of a Jira issue when the specific part of a Confluence page they rely on has changed, and stay quiet otherwise.
- Work on a freshly installed site with no existing data.
- Keep the core deterministic and unit-testable, with no LLM call in the comparison path.

## Non-goals

- Managing requirements as objects. SpecPin works on ordinary Confluence pages.
- Judging whether a change *matters*. SpecPin reports that text changed and shows it; a person decides.
- Tracking changes from Jira to Confluence (the opposite direction).

## Components

What is in `specpin/`. Rows marked *stage 4* are written, not yet run on a real site. [`contracts/stage-3-app.md`](contracts/stage-3-app.md) and [`contracts/stage-4.md`](contracts/stage-4.md) govern the details.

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
| Agent action (stage 4) | `rovo:agent` with one `action` (read-only) | `src/adapters/agent-action.js`, `src/core/agent-facts.js` | Return the facts the panel shows for an issue to a Rovo agent. The comparison stays in code. Not yet run on a real site, and the manifest entry belongs to the integrator |
| Sample data (stage 4) | none (resolvers and plain JavaScript) | `src/core/sample-*.js`, `src/core/confluence-write.js`, `src/adapters/confluence-writer.js` | Create one Confluence page as the user, pin the issue to two sections, edit the page in three guided steps and check straight after each. Not yet run on a real site |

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
| Creating and editing the sample page (stage 4) | The user (`api.asUser()`) | Confluence then applies that user's permissions. The app edits only pages recorded in its `sample:` register, and it has no delete call |

In stage 3 the app wrote nothing to Jira or Confluence. In stage 4 it writes the sample page as the user, and for that needs the scopes `write:page:confluence` and `read:space:confluence`. It has no `webtrigger`, no external fetch permission and no remote backend, so it keeps "Runs on Atlassian" eligibility.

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
| `sample:<pageId>` (stage 4) | Says that SpecPin created this page: page id, space id, creator, variant, last written version | The sample use cases only. Not yet run on a real site |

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

- **A trashed or deleted page sends SpecPin no event.** Those events need the extra scope `write:confluence-content`, which the app does not request. The stored result stays as it was. In stage 4 the panel reads the page when opened and shows a warning, not green, if it cannot be read (written, not yet run on a real site). The overview lists flagged issues only, so an unflagged pin on a trashed page shows nowhere until someone opens that issue.

- A section that is both renamed and edited is reported as `removed` (contract 7.1). It flags, but the message is wrong.
- A deleted section whose exact text exists elsewhere is reported as `moved` and does not flag (contract 7.14).
- Pages with no headings are one section, the introduction, so a pin there behaves like "watch the page" minus formatting noise.
- Changed macro parameters and replaced images are not detected (contract 7.8, 7.9).
- The acceptance suite records which cases pass and which do not.
- Pinning is manual unless auto-pin from a single Confluence link is built.

## Verified so far

**On the team's development site, 15 December 2026** (reported by the team; stage 3 app, version 3.1.0):

- Key-value data written from the Jira panel is readable in the Confluence event trigger.
- `api.asUser().requestConfluence` works from a Jira panel resolver. `api.asUser().requestJira` works from the Confluence byline resolver.
- The loop works on a real page: an edit outside the pinned sections gives no flag, a text edit inside gives a flag, bold-only and empty-line edits give no flag. Re-pin, Check now and Acknowledge work. Events arrive within seconds.
- The deployed version 3.1.0 is eligible for "Runs on Atlassian". A scope change triggers a major version upgrade, which is acceptable now.
- `avi:confluence:updated:page` carries `selfGenerated`. The `ignoreSelf` filter does not work for Confluence events, so the handler ignores `selfGenerated` events itself.

**Earlier, with the day-1 test code (since deleted):** the app received `avi:confluence:updated:page` with `updateTrigger: edit_page` and `selfGenerated: false`. `GET /wiki/api/v2/pages/{id}?version=N&body-format=...` returned distinct bodies for versions 1 and 2. The test code wrote an issue property (HTTP 201). The app no longer writes to Jira.

**Offline, on fakes:** the engine passes 12 of 12 acceptance cases, and the integration test runs pin, formatting-only edit (no flag), real edit (right pin flagged), acknowledge and re-pin through the real code.

## Not yet verified on a real site

- The stage 4 code: the sample page, the guided steps, the agent, and the new hardening. Section 15 of [`contracts/stage-4.md`](contracts/stage-4.md) lists the checks the team must run on its first deploy.
- That the app stays eligible for "Runs on Atlassian" with the stage 4 manifest (Rovo modules and two new scopes). Eligibility was verified for version 3.1.0 only.
- Whether `selfGenerated` is true for an edit that SpecPin makes as a user.
- A clean install on a second, empty site.
- The UI Kit screens cannot be unit-tested. Only their pure helper (`shared/view-model.js`) has tests. The click-through list is in [testing.md](testing.md).
