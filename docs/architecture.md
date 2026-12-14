# Architecture

> This document describes the **planned** design. Only the parts listed under [Verified so far](#verified-so-far) have been run. Update it when the design changes.

## Goals

- Tell the assignee of a Jira issue when the specific part of a Confluence page they rely on has changed, and stay quiet otherwise.
- Work on a freshly installed site with no existing data.
- Keep the core deterministic and unit-testable, with no LLM call in the comparison path.

## Non-goals

- Managing requirements as objects. SpecPin works on ordinary Confluence pages.
- Judging whether a change *matters*. SpecPin reports that text changed and shows it; a person decides.
- Tracking changes from Jira to Confluence (the opposite direction).

## Components

| Component | Forge module | Responsibility |
|---|---|---|
| Issue panel | `jira:issuePanel` (UI Kit) | Pin an issue to a page; show flag, before and after text; Acknowledge and Re-pin |
| Page byline | `confluence:contentBylineItem` (UI Kit) | Show the page author how many pinned issues the latest edit affected |
| Page-updated handler | `trigger` on `avi:confluence:updated:page` | Fetch the new page version, run the comparison, write flags |
| Resolvers | `function` via `@forge/resolver` | Backend calls for the two UI surfaces |
| Comparison engine | Plain JavaScript module, no Forge imports | Split a page into sections, normalise text, compare two versions |
| Pin store | Forge storage | Which issue is pinned to which page, version and sections |
| Agent action | `rovo:agent` with one `action` (read-only) | Return an issue's pin state to a Rovo agent |

## Data flow

```mermaid
sequenceDiagram
    participant Dev as Assignee (Jira)
    participant Panel as Issue panel
    participant Store as Pin store
    participant Author as Page author (Confluence)
    participant Trigger as Page-updated handler
    participant Engine as Comparison engine

    Dev->>Panel: Pin issue to page
    Panel->>Store: Save page id, version, section keys and hashes
    Author->>Trigger: Publish an edit (event: page id, new version)
    Trigger->>Store: Which issues are pinned to this page?
    Trigger->>Engine: Pinned version body, new version body
    Engine-->>Trigger: Changed sections
    Trigger->>Store: Flag issues pinned to a changed section
    Dev->>Panel: Open issue, see before and after
    Dev->>Panel: Acknowledge or Re-pin
```

## Comparison engine

> **Source of truth:** [`docs/contracts/README.md`](contracts/README.md) (interface, sectioning, normalisation, matching, verdicts). The summary below is only an overview.

The engine is a set of pure functions so it can be tested without Forge.

1. **Sectionise.** Walk the page body in Atlassian Document Format (a JSON tree) and split at heading nodes. Each section is keyed by its heading path, for example `Checkout > Refunds`.
2. **Normalise.** Reduce each section to comparable text with an allow-list of fields: formatting marks, whitespace and generated identifiers are never read.
3. **Hash.** Store a hash of the normalised text for each pinned section.
4. **Match.** Match sections between versions by heading path first, then by content hash. The same hash under a different heading is a rename or move, not a change. A hash match is trusted only for text of at least 20 characters (contract 7.14).
5. **Report.** For each pinned section, one of **five** verdicts: `unchanged`, `changed`, `renamed`, `moved` or `removed`. Only `changed` and `removed` raise a flag.

## Data model (draft)

Defined in [`docs/contracts/data-model.md`](contracts/data-model.md) (record shape, keys, lifecycle) and section 10 of the contract. In short: one record per issue in Forge Key-Value Store, an index key per page and issue, and `state` of `current`, `changed` or `acknowledged`.

Storing hashes instead of page text keeps page content out of app storage. Older bodies are fetched from Confluence when the before and after view is opened.

## Platform constraints

| Constraint | Consequence |
|---|---|
| The page-updated event carries page id and version but no body | The handler makes a follow-up REST call |
| Events may take up to 3 minutes to arrive (Atlassian's documented figure) | The UI must not promise instant flags; a manual "Check now" is worth having |
| `ignoreSelf` filtering works only for Jira events | The handler checks the event's `selfGenerated` field itself |
| Live docs do not emit `updated:page` | Only regular pages are supported; say so in the UI |
| One app across Jira and Confluence must declare one required product | Jira is required, Confluence optional; install into Jira first |
| Multi-product apps can be listed on the Marketplace only as paid apps | The Marketplace bonus prize is out of scope |
| Delivery guarantees for product events are not documented | Handlers must be idempotent |

## Known limits of the approach

- A section that is both renamed and edited is reported as `removed` (contract 7.1). It flags, but the message is wrong.
- A deleted section whose exact text exists elsewhere is reported as `moved` and does not flag (contract 7.14).
- Pages with no headings are one section, the introduction, so a pin there behaves like "watch the page" minus formatting noise.
- Changed macro parameters and replaced images are not detected (contract 7.8, 7.9).
- The acceptance suite records which cases pass and which do not.
- Pinning is manual unless auto-pin from a single Confluence link is built.

## Verified so far

Run on the development site on 15 December 2026 with `specpin/src/spike.js`:

- The app received `avi:confluence:updated:page` with `updateTrigger: edit_page` and `selfGenerated: false`.
- `GET /wiki/api/v2/pages/{id}?version=N&body-format=...` returned distinct bodies for version 1 and version 2 in both `storage` and `atlas_doc_format`.
- The same handler wrote an issue property with `PUT /rest/api/3/issue/{key}/properties/{propertyKey}` (HTTP 201).

Everything else in this document is design intent.
