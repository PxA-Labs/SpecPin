# SpecPin data model

> **Status:** stage 3 built this and it runs on the team's development site (verified 15 December 2026, see section 9). **[`stage-3-app.md`](stage-3-app.md) section 5 is the reference for what is stored.** Where this document and that one differ, that one wins. This document keeps the reasons. Stage 4 adds one key, `sample:` (section 3.1), which is written, not yet run on a real site.
> **Parent:** this expands section 10 of [`README.md`](README.md). If the two disagree, fix one of them in the same pull request.
> **Builds on:** ADR 0004 (store hashes, not page text). That ADR is still "Proposed".

## 1. What this document fixes

- Where pin data lives and what its keys look like.
- The exact JSON shape of a pin record, with a worked example.
- How a record changes when a pin is created, flagged, acknowledged and re-pinned.
- The size limits we must stay under, and where each number came from.

The comparison engine does not read or write storage. It takes documents and hashes in, and gives verdicts out. Storage code (stage 3) calls the engine, then saves the result. Keeping them apart lets us test the engine with no Atlassian site.

## 2. What the app must look up

| Who asks | Question | Needs |
|---|---|---|
| Issue panel | "What is this issue pinned to? Is it flagged?" | Look up by issue |
| Page-updated handler | "Which issues are pinned to this page?" | Look up by page |
| Page byline | "How many pinned issues did the last edit affect?" | Look up by page |

Two different lookups is the main design pressure. A store that is easy to read by issue is often hard to read by page.

## 3. Where the data lives

**Decision:** pin data is stored in the Forge Key-Value Store (KVS) through `@forge/kvs` with the scope `storage:app`. It is the only source of truth. As built, one pin is **two records, split by who writes them** (section 3.1), not the one record that stages 1 and 2 proposed.

**Why not a Jira issue property?** An issue property is easy to read by issue. It is hard to read by page, because that needs a Jira search. Anyone who can edit the issue can also overwrite it through the REST API, and a pin baseline should not be editable that way. Its value is also capped at 32,768 characters (section 8). See README section 10.2 for the full table of options.

**Why not Custom Entities?** They would work, but they need entity definitions in the manifest. KVS with a key prefix is enough for two lookups.

A small copy of the state in an issue property is still possible later (README open question 7). If it is added, it is written after KVS and never read back as truth.

### 3.1 Keys

As built in stage 3:

| Key | Value | Written by | Used by |
|---|---|---|---|
| `pin:<issueId>` | The baseline: page, pinned version, section paths and hashes, acknowledgement | User actions only: pin, re-pin, acknowledge | Issue panel, trigger |
| `check:<issueId>` | What the last check saw: per-section verdict, current hash, `path`, `occurrence`, version, last error | Checks only: the trigger and Check now | Issue panel, byline, overview |
| `page:<pageId>:<issueId>` | `{ "issueId": "<issueId>" }` | Pin and unpin, in the same transaction as `pin:` | Trigger and byline, with `listByPrefix('page:<pageId>:')` |

Planned in stage 4 ([`stage-4.md`](stage-4.md) section 5), written, not yet run on a real site:

| Key | Value | Written by |
|---|---|---|
| `sample:<pageId>` | A record that says SpecPin created this page: page id, space id, creator account id, time, which variant of the sample page was written last, last written version | The sample use cases only |

Example keys for issue id `10042` pinned to page id `98765`:

```text
pin:10042
check:10042
page:98765:10042
```

**Why two records per pin.** Plain KVS has no conditional write (see [`stage-3-app.md`](stage-3-app.md) 5.3). With one record, the check handler and a user action could overwrite each other. With two, a check cannot overwrite a baseline or an acknowledgement and cannot bring a deleted pin back. `state` and `changedInVersion` are **not stored**: they are computed when the two records are read (`mergeView`). A check counts only when its `pinnedAt` equals the pin's, so a check made against an old baseline is ignored after a re-pin. This is the second fix that section 9 of the earlier version of this document proposed.

Rules, each with its reason:

- **Use the numeric issue id, not the issue key.** A key like `SPEC-2` changes when an issue moves to another project. The id does not. The record keeps `issueKey` for display only.
- **One small index entry per page-and-issue pair.** Do not keep one list of issues per page. A shared list needs read, change, write. Two people pinning at the same moment would lose one update. Separate keys cannot collide.
- **Create: write `page:` first, then `pin:`.** If the second write fails, we have an index entry that points at nothing. That is harmless. The handler already ignores an index entry whose pin record is missing or has a different `pageId`. The reverse order is dangerous. A pin with no `page:` entry shows as pinned in the panel, but the handler never finds it, so a change is missed silently. That is the worst failure in this design. As built, pin and unpin use a KVS transaction (`pin:` and `page:` together), so the two writes succeed or fail as one. `check:` is written separately, by checks only.
- **Delete both keys together** when an issue is unpinned. Delete `pin:` first, then `page:`. If the second delete fails, only a dangling index entry is left, and the handler ignores it. Deleting `page:` first could leave a visible pin that is never checked.
- **Keys use only letters, digits and `:`.** That is inside the KVS key rule.
- **One page per issue.** Several pages would change the first key to `pin:<issueId>:<pageId>`. That is README open question 6. Decide before stage 3.

## 4. The pin record

> **As built.** The shape below is the *merged view* that the panel sees. It is not what is stored. Stored: `PinRecord` (baseline and acknowledgement fields) and `CheckRecord` (verdicts, current hashes, `path`, `occurrence`, `lastCheckedVersion`). The merge is `mergeView` in `src/core/pin-model.js`. Field meanings below still hold. Exact stored shapes: [`stage-3-app.md`](stage-3-app.md) 5.4 and 5.5.

### 4.1 Shape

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
      "path": ["Checkout", "Refunds"],
      "occurrence": 1,
      "hash": "<64 lowercase hex characters>",
      "verdict": "unchanged",
      "currentHash": "<64 lowercase hex characters>",
      "acknowledgedHash": null
    }
  ],
  "state": "current",
  "lastCheckedVersion": 7,
  "changedInVersion": null,
  "acknowledgedAt": null,
  "acknowledgedBy": null
}
```

This is the shape in README 10.4, plus three fields for Acknowledge: `sections[].acknowledgedHash`, `acknowledgedAt` and `acknowledgedBy`. README open question 9 left Acknowledge undecided. The extra fields are my proposal. They are all `null` until someone acknowledges. If the team picks a different Acknowledge design, remove them and keep `schemaVersion` at 1, because nothing is stored yet.

### 4.2 Fields

| Field | Type | Meaning | Changes after creation? |
|---|---|---|---|
| `schemaVersion` | integer | Version of this record shape. Lets later code migrate old records | Only by a migration |
| `issueId` | string | Numeric Jira issue id, as a string. Same as in the key | Never |
| `issueKey` | string | For display only. May go stale if the issue moves | Refreshed when the panel opens |
| `pageId` | string | Confluence page id | Never (re-pin to another page is a new pin) |
| `pinnedVersion` | integer | Page version number at pin time. The "before" view fetches this version | Re-pin only |
| `normaliserVersion` | integer | Value of `NORMALISER_VERSION` when the hashes were computed | Re-pin or hash recompute |
| `pinnedAt` | string | ISO 8601 UTC time of the pin | Re-pin only |
| `pinnedBy` | string | Atlassian account id of the person who pinned. Not an email address | Re-pin only |
| `sections` | array | Pinned sections. 1 to 20 entries | See below |
| `sections[].pinId` | string | Unique within this record. Passed to the engine as `pinId` | Never |
| `sections[].pinnedPath` | string[] | Heading path at pin time. Shown to the user as "you pinned this" | Re-pin only |
| `sections[].path` | string[] | Where the section is now. Passed to the engine as `path`. Differs from `pinnedPath` after a rename or move | After every check whose verdict is not `removed` |
| `sections[].occurrence` | integer | Which of several same-path sections. Passed as `occurrence` | After every check whose verdict is not `removed` |
| `sections[].hash` | string | The baseline. Passed to the engine as `hash` | Re-pin only |
| `sections[].verdict` | string | Latest verdict: one of the five in `VERDICTS` | Every check |
| `sections[].currentHash` | string or null | Hash of the matched section in `lastCheckedVersion`. `null` if `removed` | Every check |
| `sections[].acknowledgedHash` | string or null | The `currentHash` a person accepted, or the string `"removed"` if they accepted a removal. `null` if never acknowledged | Acknowledge, re-pin |
| `state` | string | `current`, `changed` or `acknowledged` | Every check, Acknowledge, re-pin |
| `lastCheckedVersion` | integer | Newest page version compared so far | Every check |
| `changedInVersion` | integer or null | Page version in which the flag was first raised | Check, re-pin |
| `acknowledgedAt` | string or null | ISO 8601 UTC time of the last Acknowledge | Acknowledge, re-pin |
| `acknowledgedBy` | string or null | Account id of who acknowledged | Acknowledge, re-pin |

What `state` means:

| `state` | Meaning | Panel shows |
|---|---|---|
| `current` | No section has the verdict `changed` or `removed` | Nothing, or a quiet note when a section's `path` differs from its `pinnedPath` (see below) |
| `changed` | At least one section is `changed` or `removed`, and the person has not accepted it | The flag, with before and after |
| `acknowledged` | A person accepted the current state of every flagged section | A calm "acknowledged" note |

**The renamed or moved note comes from the data, not from the latest verdict.** The panel shows the quiet note for every section whose `path` differs from `pinnedPath`. It does not look at `verdict`. *Reason:* after a rename the record is updated (5.2 step 6), so the next check finds the section at its new path and the verdict is `unchanged`. A note driven by the verdict would vanish on the next page edit although the heading is still renamed. Which note to show:

- `path` has the same length as `pinnedPath` and the same elements except the last: "Section renamed to <last element of `path`>".
- Any other difference: "Section moved to <`path` joined with ` > `>". This also covers an ancestor that was renamed (README 7.1).

If a later edit puts the heading back, `path` equals `pinnedPath` again and the note disappears.

### 4.3 Worked example

Issue `SPEC-2` (id `10042`) is pinned to the Refunds section of page `98765` at version 7. Hash values here are **illustrative only**. They are SHA-256 of made-up strings, not real section hashes. Real ones come from `hashSection`.

**Step 1. Pin created at version 7.** The person picks `Checkout > Refunds`. The app fetches version 7, runs `sectionise`, and calls `hashSection` on the chosen section.

```json
{
  "schemaVersion": 1,
  "issueId": "10042",
  "issueKey": "SPEC-2",
  "pageId": "98765",
  "pinnedVersion": 7,
  "normaliserVersion": 1,
  "pinnedAt": "2026-12-16T09:30:00.000Z",
  "pinnedBy": "account-id-of-the-pinner",
  "sections": [
    {
      "pinId": "s1",
      "pinnedPath": ["Checkout", "Refunds"],
      "path": ["Checkout", "Refunds"],
      "occurrence": 1,
      "hash": "2e3ee8867b1ca5f311510dba0394d68146a95e897e979ed2264a288efee056cd",
      "verdict": "unchanged",
      "currentHash": "2e3ee8867b1ca5f311510dba0394d68146a95e897e979ed2264a288efee056cd",
      "acknowledgedHash": null
    }
  ],
  "state": "current",
  "lastCheckedVersion": 7,
  "changedInVersion": null,
  "acknowledgedAt": null,
  "acknowledgedBy": null
}
```

Two keys are written: `pin:10042` (above) and `page:98765:10042` with value `{ "issueId": "10042" }`.

**Step 2. Someone edits the section in version 8.** The handler gets the event, fetches version 8, and calls `comparePage(null, afterDoc, [{ pinId: "s1", path: ["Checkout","Refunds"], occurrence: 1, hash: <stored hash> }])`. The verdict is `changed`. Only these fields change:

```json
{
  "sections": [
    {
      "pinId": "s1",
      "verdict": "changed",
      "currentHash": "2c5bfbbe731a9ebc7f25532131b0c7f3d4a4ef10b828ca7051789f882c3489c9"
    }
  ],
  "state": "changed",
  "lastCheckedVersion": 8,
  "changedInVersion": 8
}
```

(Only the changed fields are shown. All other fields keep their value.) `hash` is **not** touched. It is still the baseline.

**Step 3. Version 9 edits an unrelated section.** The handler compares against the baseline again, not against version 8. The verdict is still `changed`, `lastCheckedVersion` becomes 9, and `changedInVersion` stays 8. This is the rule from README 3.5.

**Step 4. The person acknowledges.** `acknowledgedHash` becomes the `currentHash` they saw, `state` becomes `acknowledged`, and `acknowledgedAt` and `acknowledgedBy` are set. `hash` is still the baseline.

## 5. Lifecycle

> **As built.** The steps below say "write `pin:<issueId>`" for a check. In the built app a check writes `check:<issueId>` and a user action writes `pin:<issueId>`, and `state` is computed on read (section 3.1). The transitions and the reasons are as written. Where a step differs in detail, [`stage-3-app.md`](stage-3-app.md) wins.

```mermaid
stateDiagram-v2
    [*] --> current: Pin created
    current --> changed: Check finds changed or removed
    changed --> acknowledged: Acknowledge
    acknowledged --> changed: Later edit gives a new hash
    changed --> current: Section reverts to the baseline
    acknowledged --> current: Section reverts to the baseline
    changed --> current: Re-pin
    acknowledged --> current: Re-pin
    current --> [*]: Unpin
    changed --> [*]: Unpin
    acknowledged --> [*]: Unpin
```

### 5.1 Create a pin

Triggered by the person in the issue panel.

1. Fetch the page at its latest version `N` in `atlas_doc_format`. If `body.atlas_doc_format.value` is a string, `JSON.parse` it (README 3.5).
2. Call `sectionise`. Show the sections. The person picks 1 to 20.
3. Call `hashSection` on each chosen section.
4. Build the record: `pinnedVersion = N`, `lastCheckedVersion = N`, `normaliserVersion = NORMALISER_VERSION`, `state = "current"`, every `verdict = "unchanged"`, every `currentHash = hash`, all acknowledge fields `null`.
5. Write `page:<pageId>:<issueId>`, then `pin:<issueId>`.

*Reason for storing `currentHash = hash` at creation:* the panel can render any record without special cases for "never checked".

If the issue already has a pin, creating a new one is a re-pin (5.4), not a second record.

### 5.2 Check and flag

Triggered by `avi:confluence:updated:page` for page `P`, new version `V`.

1. Query keys with `beginsWith("page:P:")`. Page through the results with the cursor. Do not store cursors.
2. For each `issueId`, read `pin:<issueId>`. Skip it if the record is missing or its `pageId` is not `P`.
3. Skip it if `V < lastCheckedVersion`. *Reason:* events can repeat or arrive out of order, and the handler must give the same record when run twice. Running the same `V` again is allowed and changes nothing.
4. If `normaliserVersion` is not `NORMALISER_VERSION`, recompute the baselines first (section 6). Do not compare old hashes.
5. Fetch version `V` once per page, not once per issue. Call `comparePage(null, afterDoc, sections.map(({pinId, path, occurrence, hash}) => ({pinId, path, occurrence, hash})))`.
6. For each returned verdict, update the section:
   - `verdict` and `currentHash = newHash`.
   - If the verdict is anything except `removed`: set `path = newPath` and `occurrence = newOccurrence`. *Reason:* after `renamed` or `moved`, a new section created later at the old path would otherwise read as `changed`. After `changed` or `unchanged`, the path is the same, but the occurrence can have shifted because a duplicate heading was inserted or deleted before it (README 7.3). Storing it keeps the next check pointed at the right section. A `removed` pin keeps its last `path` and `occurrence`, so a section restored later at that place is found again.
7. Work out `state`:
   - No section has `flag: true`: `state = "current"`, `changedInVersion = null`. This is how a revert clears the flag.
   - Some section is flagged, and for **every** flagged section `currentHash` equals `acknowledgedHash`: `state = "acknowledged"`. *Reason:* the person already accepted exactly this content. The same change must not flag twice.
   - Otherwise: `state = "changed"`. If it was not `changed` before, set `changedInVersion = V`. If it was already `changed`, keep the old `changedInVersion`.
8. Set `lastCheckedVersion = V` and write `pin:<issueId>`.

A `removed` section has `currentHash = null`. To compare it, use the sentinel string `"removed"`: a section counts as acknowledged when `(currentHash ?? "removed") === acknowledgedHash`. Acknowledge stores the same sentinel. *Reason:* a plain `null` would mean both "never acknowledged" and "acknowledged the removal". Stage 3 must test this case. It is the least obvious one.

Events may take up to 3 minutes to arrive (`docs/architecture.md`). The panel must show `lastCheckedVersion`, so a person can see how fresh the flag is.

### 5.3 Acknowledge

Triggered by the person. Acknowledge means "I have seen this change and the issue is still correct". It does **not** move the baseline.

1. Read the record. If `state` is not `changed`, do nothing.
2. For every section with a flagged verdict, set `acknowledgedHash = currentHash ?? "removed"`. The string `"removed"` is the sentinel from 5.2 for a removed section, whose `currentHash` is `null`. Writing a plain `null` here would mean "never acknowledged", and the next check would flag the same removal again.
3. Set `state = "acknowledged"`, `acknowledgedAt = now`, `acknowledgedBy = <caller account id>`.
4. Write `pin:<issueId>`.

*Reason the baseline stays:* if the baseline moved on Acknowledge, a later edit would be compared to the acknowledged text. That hides how far the page has drifted from what the issue was built against. Re-pin is the explicit way to move the baseline.

*Trade-off:* an acknowledged pin stays "different from baseline" forever, so every later change to that section re-flags it (the hash differs from `acknowledgedHash`). That is intended. If the team finds it noisy, Re-pin is the cure.

### 5.4 Re-pin

Triggered by the person. Re-pin means "the issue now depends on the page as it is today".

1. Fetch the latest page version `N` and sectionise it.
2. For each section in the record, find it again by its current `path` and `occurrence`. If one is gone (`removed`), ask the person to choose a new section or drop it.
3. Recompute `hash` with `hashSection`. Set `pinnedPath = path`.
4. Set `pinnedVersion = N`, `lastCheckedVersion = N`, `normaliserVersion = NORMALISER_VERSION`, `pinnedAt = now`, `pinnedBy = <caller>`.
5. Set every `verdict = "unchanged"`, `currentHash = hash`, `acknowledgedHash = null`, `state = "current"`, `changedInVersion = null`, `acknowledgedAt = null`, `acknowledgedBy = null`.
6. If the page id changed, write the new `page:` key, then write `pin:`, then delete the old `page:` key. *Reason:* at every step the pin is reachable from the page it points to.

*Reason `pinnedVersion` moves:* the before view fetches `pinnedVersion`. After a re-pin the "before" is the page the person just accepted.

### 5.5 Unpin

Delete `pin:<issueId>`, then `page:<pageId>:<issueId>`.

## 6. Hash recompute when the rules change

If `normaliserVersion` in a record differs from the engine's `NORMALISER_VERSION`, the stored hashes were made by other rules. Comparing them would give false `changed` verdicts for every pin.

1. Fetch the page at `pinnedVersion`. This needs Confluence to still hold that version (ADR 0004 names this risk).
2. Sectionise it. Find each section by `pinnedPath` and `occurrence`.
3. Recompute `hash` and set `normaliserVersion`.
4. Set `acknowledgedHash = null`. It was made by the old rules too.
5. Then run the normal check (5.2).

If the old version is gone or the section is not found, set `state = "changed"` with a note that the baseline could not be rebuilt, and ask the person to re-pin. Do not guess.

### 6.1 A trashed or deleted page (stage 4, H9)

SpecPin subscribes to `avi:confluence:updated:page` only. Trashing or deleting a page sends other events. Those need the extra scope `write:confluence-content`, which the team has not approved and the app does not request. So when a pinned page is trashed or deleted, **nothing tells SpecPin** and the stored result stays as it was.

What stage 4 does, written, not yet run on a real site: when the issue panel reads the page as the user and the page is trashed or deleted, the panel shows a warning and no green "Unchanged" instead of the old result. Confluence's API does not say whether a trashed page answers 404 or 200 with `status: "trashed"`, so both are treated as "not found".

Not covered: the overview lists flagged issues only, so an unflagged pin on a trashed page shows nowhere until someone opens that issue. The byline cannot help, because the page is gone.

## 7. What is never stored

- Page bodies or section text. The only page text we keep is heading titles inside paths.
- Tokens, secrets, email addresses or display names. `pinnedBy` and `acknowledgedBy` hold account ids only.
- Cursors from KVS queries (the documentation says they may not be stable).

Heading titles can themselves be sensitive (a title like "Layoffs plan"). That is a consequence of ADR 0004. Say so in the privacy note.

## 8. Size limits

Checked against official pages on 15 December 2026. Read the "Source" column before trusting a number.

| Limit | Value | Source | What we do |
|---|---|---|---|
| KVS key length | 500 characters | <https://developer.atlassian.com/platform/forge/limits-kvs-ce/> | Our keys are under 50 characters |
| KVS key format | `/^(?!\s+$)[a-zA-Z0-9:._\s-#]+$/` (as printed on the page) | same | Letters, digits and `:` only |
| KVS value size | 240 KiB per persisted value, measured in raw form | same | Cap a pin at 20 sections |
| KVS object depth | 31 | same | The record is 3 levels deep (record, `sections`, `pinnedPath`) |
| KVS transaction | 25 operations, each key once, 4MB payload, counted as one write | same | We need 2 operations |
| KVS per-key throughput | Reads 12 MB/s, writes 1 MB/s, queries 24 MB/s per index value | same | Not a concern at this size |
| Per-installation operations | 1000 requests/second. Reads and writes: 4000 per minute each, counted in 10KB steps. Shared with Custom Entities | same | See the budget below |
| KVS query page size | Default 10. Maximum 100 in the `limit` section, but a code comment on the same page says "20" | <https://developer.atlassian.com/platform/forge/runtime-reference/storage-api-query/> | Page with the cursor. Do not assume more than 10 per page |
| KVS query filter | One `where` condition, on `key` only, `beginsWith` only | same | The page index is built into the key |
| Jira issue property value | 32768. The Jira OpenAPI file says "characters" for the set-property operations and "bytes" in the property schema descriptions | <https://developer.atlassian.com/cloud/jira/platform/swagger-v3.v3.json> (operation "Set issue property") | Treat it as bytes, the stricter reading. Only matters if the mirror is built |
| Jira issue property key | 255 characters | same file | Only matters for the mirror |

**Record size.** A section entry is about 350 to 450 bytes: two paths, two 64-character hashes, one acknowledged hash. Twenty sections come to roughly 8 to 9 KB, plus about 400 bytes for the rest. That is far under 240 KiB, and it fits under 32,768 as well. This is my estimate from the shape, not a measurement. Stage 3 should write a unit test that builds a 20-section record with long titles and checks `Buffer.byteLength(JSON.stringify(record))`.

*Why still cap at 20 sections:* not because of size, but so the panel stays readable. This is README open question 12.

**Operation budget for one page edit** that touches `K` pinned issues: 1 query for the page index (more if over one page of results), `K` reads, up to `K` writes. The 10KB rounding means each record read or write counts as 1 request while under 10 KB. At `K = 50` that is about 100 of the 4000 per-minute reads and writes. Edits arrive in bursts, so a very popular page could use up a minute's budget. We do not know what happens at the limit beyond the `TOO_MANY_REQUESTS` error on transactions, so the handler must be safe to run again.

## 9. Verified and unverified

**Verified by the team on its development site, 15 December 2026** (stage 3 app, version 3.1.0): KVS data written from the Jira panel is readable in the Confluence event trigger; the loop works on a real page (an edit outside the pinned sections gives no flag, a text edit inside gives a flag, bold-only and empty-line edits give no flag; Re-pin, Check now and Acknowledge work; events arrive within seconds). This also shows that the `@forge/kvs` calls, the `storage:app` scope and the `page:` prefix listing work as the app uses them.

**Resolved by design in stage 3:** the race on the pin record (the last bullet below). Plain KVS has no conditional write, so the record was split by writer (section 3.1).

**Still unverified.** The list below is from stage 1 and is kept as written. Items that the verified loop above covers in practice (the KVS API, the `storage:app` scope, a write being visible to a prefix query) are no longer open for the app as used, but the team has not checked the limits themselves (query page size, transaction unit, behaviour at the per-installation limits).

- The **exact KVS API**: how to write a transaction, how to read a key, the exact `query().where(...)` call. I read the limits page and the query page only. The package name `@forge/kvs` comes from the query page's examples.
- Whether the **manifest** needs a `storage:app` scope for KVS. I did not read it.
- Whether a KVS **read sees a write immediately**, including prefix queries. The handler design assumes it does. If not, an immediate re-check after pinning could miss the new entry.
- The **query page size maximum**. The page says 100 in one place and 20 in a code comment. Test it before relying on either.
- Whether a **write to a missing key fails or creates it**, and whether a transaction can mix a set on `pin:` and `page:` keys of different kinds. Not read.
- What happens when the **per-installation operation limits** are exceeded for non-transaction calls. The page names the error only for transactions. The page also marks the writes limit with an asterisk but I saw no footnote text.
- The **unit of "4MB"** in the transaction limit (10^6 or 2^20 bytes). Not stated.
- The **KVS key regex** exactly as the page prints it contains `\s-#`, which a regex engine reads as a range. I copied it as printed and did not test it. Our keys avoid the question.
- Whether the **Jira limit is characters or bytes**. The same file says both.
- Whether **Confluence keeps old page versions** long enough for the before view and for hash recompute. ADR 0004 already lists this.
- Whether **`avi:confluence:updated:page` fires for every change** that alters a section (inline comments, restores, page moves). Not checked here.
- The **record size estimate** in section 8 is arithmetic, not a measurement.
- **A race on the pin record.** The check handler (5.2) and the person's actions (Acknowledge 5.3, Re-pin 5.4, Unpin 5.5) all read `pin:<issueId>`, change it and write the whole record back. If they interleave, one write silently undoes the other. Examples: the handler reads the record, the person re-pins, the handler writes its stale copy back and the new baseline is lost. Or the person unpins, the handler writes the record back, and the pin returns without its `page:` entry. Whether KVS offers a conditional write or a compare-and-set is **not verified**. Proposed fix, in order of preference: (1) add an integer `revision` to the record, and write with a transaction that fails if the stored `revision` is not the one that was read, then retry; this needs the transaction API to support such a check; (2) if it does not, split the record by writer, so the handler writes only `check:<issueId>` (verdicts, current hashes, `path`, `occurrence`, `lastCheckedVersion`) and the person's actions write only `pin:<issueId>` (baseline and acknowledge fields), with the panel merging the two and computing `state` when it reads; (3) at the least, the handler re-reads the record just before writing and skips the write if `pinnedAt` or `acknowledgedAt` changed. Option 3 narrows the window and does not close it. Not decided.
- The Acknowledge design (section 5.3) and the extra fields in 4.1 are **my proposal**, not a team decision (README open question 9).

## 10. Open questions this document adds

1. **Acknowledge on a `removed` section.** There is no `currentHash` to remember, so section 5.2 uses a sentinel. A simpler option: Acknowledge on `removed` is not allowed, and the person must Re-pin or Unpin. Which do we want?
2. **Should Acknowledge also clear the issue-level flag in Jira?** This document only changes KVS. What the issue shows is a stage 3 decision (README open question 7).
3. **Do we keep a history of acknowledgements?** This model keeps only the last one. A history would grow the record.
