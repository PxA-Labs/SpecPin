# SpecPin stage 1 contract

> **Status:** proposed by the stage 1 lead on 15 December 2026. Not yet reviewed by the team.
> **Scope:** this document is the single source of truth for the comparison engine's interface, its rules, the 12 acceptance cases, the fixture layout and the pin data model.
> **Nothing here is implemented yet.** Stage 1 produces documents, fixtures, stubs and a test runner. The engine is written in stage 2.

If this document disagrees with `docs/architecture.md` or `docs/testing.md`, this document wins for stage 1 and stage 2. The differences are listed in [section 11](#11-open-questions-for-the-team) so the team can update the older documents.

## Contents

1. [Why a contract first](#1-why-a-contract-first)
2. [Words we use](#2-words-we-use)
3. [Engine public interface](#3-engine-public-interface)
4. [How a page is split into sections](#4-how-a-page-is-split-into-sections)
5. [Normalisation rules](#5-normalisation-rules)
6. [Matching and verdicts](#6-matching-and-verdicts)
7. [Hard cases, stated honestly](#7-hard-cases-stated-honestly)
8. [The 12 acceptance cases](#8-the-12-acceptance-cases)
9. [Fixture layout and test runner](#9-fixture-layout-and-test-runner)
10. [Data model](#10-data-model)
11. [Open questions for the team](#11-open-questions-for-the-team)
12. [Sources checked](#12-sources-checked)
13. [Unverified](#13-unverified)

---

## 1. Why a contract first

SpecPin makes one claim: *it flags an issue only when the part of the page that issue depends on has really changed.* A claim like that is easy to fake by adjusting the expected answers after the code is written. So we fix the answers first.

- The expected verdicts in section 8 are written before any comparison code exists.
- The engine is a set of pure functions. It imports nothing from Forge. It can be tested with `node --test` and no Atlassian site.
- Every rule below has a reason next to it. If you disagree with a rule, change this document in a pull request and say why. Do not change a fixture to make a test pass (see `CONTRIBUTING.md`).

### Who writes what in stage 1

| Path | Contents | State after stage 1 |
|---|---|---|
| `docs/contracts/README.md` | This contract | Written |
| `specpin/src/engine/` | Interface stubs. Every function throws `Error('not implemented')` | Stubs only |
| `specpin/test/acceptance/cases/` | 12 fixture folders | Written |
| `specpin/test/acceptance/fixtures.test.js` | Fixture checks. Real tests that pass in stage 1 | Written |
| `specpin/test/acceptance/run.test.js` | The acceptance runner. `todo` while the engine is a stub | Written |
| `specpin/package.json` | One new line: the `test` script | Changed |

Nothing else in the repository changes in stage 1.

---

## 2. Words we use

| Word | Meaning |
|---|---|
| **ADF** | Atlassian Document Format. A JSON tree that describes a page body. The root is `{ "version": 1, "type": "doc", "content": [...] }`. |
| **Block node** | A node that sits on its own line: paragraph, heading, list, table, panel and so on. |
| **Inline node** | A node inside a block: text, mention, date, status, emoji, hard break. |
| **Mark** | Formatting attached to a text node, for example `strong` (bold) or `em` (italic). |
| **Section** | A heading plus everything under it, up to the next heading of the same or a higher level. |
| **Heading path** | The list of heading titles from the outermost heading down to the section. Example: `["Checkout", "Refunds"]`. |
| **Introduction** | The content before the first heading. Its path is the empty list `[]`. |
| **Canonical text** | The plain string a section is reduced to before hashing. Two sections "mean the same" exactly when their canonical text is equal. |
| **Baseline** | The canonical-text hash of a pinned section at the moment it was pinned. |
| **Pinned section** | One section that one issue depends on, with its baseline. |
| **Verdict** | The engine's answer for one pinned section: `unchanged`, `changed`, `renamed`, `moved` or `removed`. |
| **Flag** | The visible warning on a Jira issue. Raised only for `changed` and `removed`. |

---

## 3. Engine public interface

All engine code lives in `specpin/src/engine/`. Other code imports only from `specpin/src/engine/index.js`.

Rules for the module:

- Plain JavaScript, ES module syntax (`export function ...`), like the rest of `specpin/src`.
- Relative imports inside the engine and the tests must include the file extension (`./normalise.js`). Plain Node needs it. That the Forge bundler also accepts it is **expected, not verified** (see [13](#13-unverified)). Stage 2 should check it with one deploy before the engine grows.
- No imports from `@forge/*`. No network, no clock, no randomness. Same input, same output.
- Only Node built-ins. `node:crypto` is the only one the engine needs.
- Functions never change their arguments.
- Functions never throw on an unknown node type. Atlassian adds node types over time, and one new node must not break every pin on a page.

A suggested split of files (not binding): `sectionise.js`, `normalise.js`, `hash.js`, `compare.js`, and `index.js` that re-exports them.

### 3.1 Constants

```js
/** Version of the normalisation rules in section 5. Add 1 whenever a rule changes. */
export const NORMALISER_VERSION = 1;

/** The five verdicts, in a fixed order. */
export const VERDICTS = ['unchanged', 'changed', 'renamed', 'moved', 'removed'];

/**
 * Step 4 of the matching (6.2) accepts a hash match only if the canonical text
 * has at least this many characters (UTF-16 code units, as `string.length`). See 7.14.
 */
export const MIN_MOVE_MATCH_LENGTH = 20;

/** SHA-256 of the empty string. The hash of a section with no meaning-bearing content. */
export const EMPTY_HASH = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
```

Why a version number: stored hashes are only comparable if they were produced by the same rules. If a rule changes after real pins exist, old hashes must be recomputed, not compared. Section 10 says how.

### 3.2 Types

```js
/**
 * One section of a page.
 *
 * @typedef {Object} Section
 * @property {string[]} path
 *   Heading titles from the outermost ancestor down to this section.
 *   Each title is already normalised (see 4.3). [] for the introduction.
 * @property {string} title
 *   The last element of `path`. '' for the introduction.
 * @property {number} level
 *   Heading level, 1 to 6. 0 for the introduction.
 * @property {number} occurrence
 *   1-based position among sections with exactly the same `path`,
 *   counted in document order. 1 unless the page has duplicate headings.
 * @property {number} index
 *   0-based position of the section in document order. The introduction is always 0.
 * @property {Object[]} body
 *   The ADF block nodes that belong to the section. The section's own heading
 *   is NOT included. Sub-headings and their content ARE included (see 4.2).
 */

/**
 * One section that an issue is pinned to. Input to comparePage.
 *
 * @typedef {Object} PinnedSection
 * @property {string} pinId
 *   Any string that is unique within one comparePage call.
 * @property {string[]} path
 *   Heading path of the section at pin time.
 * @property {number} [occurrence=1]
 *   Which of several same-path sections was pinned.
 * @property {string} [hash]
 *   The baseline hash stored at pin time. If absent, the engine computes it
 *   from `beforeDoc`.
 */

/**
 * The engine's answer for one pinned section. Output of comparePage.
 *
 * @typedef {Object} PinVerdict
 * @property {string} pinId
 * @property {'unchanged'|'changed'|'renamed'|'moved'|'removed'} verdict
 * @property {boolean} flag
 *   true exactly when verdict is 'changed' or 'removed'.
 * @property {string} baselineHash
 *   The hash the comparison used as the baseline.
 * @property {string[]|null} newPath
 *   Path of the section in `afterDoc` that the pin was matched to. null when removed.
 * @property {number|null} newOccurrence
 *   Occurrence of that section in `afterDoc`. null when removed.
 * @property {string|null} newHash
 *   Hash of that section in `afterDoc`. null when removed.
 */
```

### 3.3 Functions

```js
/**
 * Split a page into sections.
 *
 * @param {Object} adfDoc  A parsed ADF document: { version: 1, type: 'doc', content: [...] }.
 * @returns {Section[]}    In document order. Never empty: element 0 is always the
 *                         introduction, even when it has no content.
 * @throws {TypeError}     If adfDoc is not an object with type 'doc' and an array `content`.
 */
export function sectionise(adfDoc) {}

/**
 * Reduce a section to its canonical text (section 5).
 * Reads only `section.body`. The section's own heading is not part of the result.
 *
 * @param {Section} section
 * @returns {string}  Canonical text. '' when the section has no meaning-bearing content.
 */
export function normalise(section) {}

/**
 * Hash a section.
 * Defined as: SHA-256 of the UTF-8 bytes of normalise(section), as 64 lowercase hex characters.
 *
 * @param {Section} section
 * @returns {string}
 */
export function hashSection(section) {}

/**
 * Decide, for each pinned section, what happened to it between two versions of a page.
 *
 * @param {Object|null} beforeDoc
 *   The page at the pinned version. May be null if every pin carries a `hash`.
 * @param {Object} afterDoc
 *   The page at the version being checked.
 * @param {PinnedSection[]} pinnedSections
 * @returns {PinVerdict[]}
 *   One entry per pinned section, in the same order as the input.
 * @throws {TypeError}  If afterDoc is not a valid doc, or beforeDoc is neither null nor a valid doc.
 * @throws {Error}      'pin not found in beforeDoc: <pinId>' if a pin has no `hash` and
 *                      its path and occurrence do not exist in beforeDoc (or beforeDoc is null).
 */
export function comparePage(beforeDoc, afterDoc, pinnedSections) {}

/**
 * A display label for a section. For logs and the UI only. Never parse it back.
 * ([], 1) -> '(Introduction)'
 * (['Checkout', 'Refunds'], 1) -> 'Checkout > Refunds'
 * (['Edge cases', 'Example'], 2) -> 'Edge cases > Example (2)'
 *
 * @param {string[]} path
 * @param {number} [occurrence=1]
 * @returns {string}
 */
export function sectionKey(path, occurrence) {}
```

### 3.4 Why `comparePage` takes both a document and a hash

There are two callers, and they have different inputs.

- **The acceptance tests** have two documents and no stored hashes. Fixtures cannot contain real hashes, because the hashing code does not exist yet. So the engine computes the baseline from `beforeDoc`.
- **The page-updated handler** has stored hashes (ADR 0004). It can pass `beforeDoc = null` and fetch only the new version. That is one REST call instead of two, and it still works if Confluence no longer holds the old version.

Both callers run the same matching code. The only difference is where the baseline hash comes from:

> The baseline hash of a pin is `pin.hash` if it is present. Otherwise it is `hashSection` of the section in `beforeDoc` with the pin's `path` and `occurrence`.

The matching in section 6 uses only the pin's path, its occurrence, its baseline hash and the sections of `afterDoc`. It never looks at `beforeDoc` again. This keeps the tests and production on one code path.

### 3.5 What the caller must do (not the engine)

- Parse the body. The Confluence REST API returns the ADF body inside `body.atlas_doc_format.value`. The day-1 spike treated that value as a string. The caller must `JSON.parse` it if it is a string. The engine takes parsed objects only.
- Compare against the **pin baseline**, not against the previous page version. If version 8 changes a section and version 9 edits something unrelated, the pin is still `changed` at version 9. If version 10 puts the old text back, the pin is `unchanged` again and the flag clears. This is what "revert to the pinned text" in `docs/testing.md` asks for, and it needs no extra code.

---

## 4. How a page is split into sections

### 4.1 Which headings split the page

1. Take `doc.content`, the top-level block nodes.
2. Replace each `layoutSection` node with the content of its `layoutColumn` children, in order. Layouts (two or three columns) are a visual wrapper. A heading inside a column is still a normal heading to the reader.
3. In the resulting flat list, every `heading` node with a valid `level` and a non-empty title starts a section. A valid level is an integer from 1 to 6.

A `heading` node whose `attrs.level` is missing or not an integer from 1 to 6 is treated as a **paragraph**: it starts nothing, and its text joins the body of the section around it (5.3 treats it like any paragraph). *Reason:* a section needs a level to find where it ends (4.2), and guessing one would silently move other sections' boundaries. Cost: the text is covered by the pin of the section above it, so an edit to it flags that pin.

Headings inside other containers do **not** start a section. That covers table cells, panels, expands and macros with a body. They are part of the body of the section around them.

*Reason:* splitting inside a table cell would tear the table in two. The ADF schema allows headings in those containers, so the rule must say what happens.

A heading whose title is empty after normalisation is ignored. It starts nothing and contributes nothing.

*Reason:* an empty heading has no name to pin to.

### 4.2 What belongs to a section

A section's body is every block after its heading, up to but not including the next heading whose level is the same or higher (a smaller or equal number). **Sub-sections are part of their parent.**

Example: pinning `Checkout` (level 1) covers `Checkout > Payment methods` and `Checkout > Refunds` (level 2) as well.

*Reason:* this is what a reader means by "the Checkout section". The other option is to stop at the next heading of any level. Then a pin on `Checkout` would cover only its opening paragraph. Edits to `Refunds` would be missed without any warning. A missed change is the worst failure this app can have. A user who wants precision pins the sub-section instead.

*Cost:* a pin on a parent section flags on any edit below it, including a renamed sub-heading. Case 12 tests this on purpose.

### 4.3 Heading titles and paths

- A heading's title is its inline content run through the same rules as a paragraph (section 5), so marks and extra spaces do not matter. `**Refunds** ` and `Refunds` are the same title.
- Titles are case-sensitive. `Refunds` and `refunds` are different titles.
- The path is built with a stack. For a heading of level L: remove every heading from the stack whose level is L or greater, then push this heading. The path is the titles on the stack.
- Skipped levels are fine. A level 3 heading directly under a level 1 heading is its child.
- Two sections can have the same path. They are told apart by `occurrence` (1, 2, ...), counted in document order.

### 4.4 The introduction

Blocks before the first heading form the introduction: `path: []`, `level: 0`, `index: 0`. It is always returned, even when it is empty.

A page with no headings is therefore one section, the introduction, holding the whole page. This is the "whole-page fallback" from `docs/architecture.md`, with no special code.

### 4.5 The fixture page, sectioned

The fixture page in section 8 must produce exactly these sections:

| index | path | level | occurrence |
|---|---|---|---|
| 0 | `[]` | 0 | 1 |
| 1 | `["Checkout"]` | 1 | 1 |
| 2 | `["Checkout", "Payment methods"]` | 2 | 1 |
| 3 | `["Checkout", "Refunds"]` | 2 | 1 |
| 4 | `["Checkout", "Refunds", "Partial refunds"]` | 3 | 1 |
| 5 | `["Requirements"]` | 1 | 1 |
| 6 | `["Edge cases"]` | 1 | 1 |
| 7 | `["Edge cases", "Example"]` | 2 | 1 |
| 8 | `["Edge cases", "Example"]` | 2 | 2 |
| 9 | `["Rollout plan"]` | 1 | 1 |

---

## 5. Normalisation rules

### 5.1 The main idea: an allow-list

The engine does not "strip" volatile attributes. It builds the canonical text from a short list of fields it has chosen to read. Everything else is never looked at.

*Reason:* a deny-list ("remove `localId`, remove `colwidth`, ...") breaks the day Atlassian adds a new attribute. An allow-list cannot raise a false flag because of an attribute nobody has heard of yet.

The canonical text is **the words of the section, in reading order**, with a few markers for things that are not words.

### 5.2 Building the canonical text

**Step 1. Clean each piece of text** (`cleanText`):

1. Apply Unicode NFC (`str.normalize('NFC')`). *Reason:* "é" can be stored as one code point or two. They look identical and should compare equal.
2. Replace every control character (U+0000 to U+001F, U+007F to U+009F) with a space. This includes tab and newline.
3. Delete these invisible characters: U+200B (zero-width space), U+2060 (word joiner), U+FEFF (byte order mark), U+00AD (soft hyphen). *Reason:* they change nothing a reader sees. U+200C and U+200D are kept, because they change how some scripts and emoji are drawn.
4. Delete the four marker characters used below: `⟦` (U+27E6), `⟧` (U+27E7), `␞` (U+241E), `␟` (U+241F). *Reason:* page text can then never be confused with a marker.

**Step 2. Turn each block into a block string.** Concatenate what its inline nodes contribute, with **no separator** between them. Then replace every run of whitespace (JavaScript `\s+`, which includes the non-breaking space) with one space, and trim both ends.

*Reason for "no separator":* bold in the middle of a word, or an inline comment, splits one text node into several. Joining them with nothing gives back the original words.

**Step 3. Join the block strings** of the section, in document order, with one space. Drop empty block strings.

*Reason:* pressing Enter or Shift+Enter in the middle of a paragraph is a whitespace edit to the author. Under this rule it is one for the engine as well.

**Markers.** A non-text item is written as `⟦kind:value⟧`, where `value` has been through `cleanText`. Tables use `␞` before each row and `␟` before each cell.

### 5.3 What each node contributes

Inline nodes:

| Node | Contributes | Ignored | Why |
|---|---|---|---|
| `text` | `cleanText(text)`. **Nothing** if the node has a `strike` mark | All other marks | See 5.4 |
| `hardBreak` | One space | | A line break is whitespace |
| `mention` | `⟦mention:<attrs.id>⟧` | `text`, `userType`, `accessLevel`, `localId` | The account id is stable. The display name changes when a person renames themselves, and that is not a page edit |
| `date` | `⟦date:<attrs.timestamp>⟧` | `localId` | A changed date is a changed deadline. The value is copied as a string and never interpreted |
| `status` | `⟦status:<attrs.text>⟧` | `color`, `style`, `localId` | The label is the content. The colour is presentation |
| `emoji` | `⟦emoji:<attrs.shortName>⟧` | `id`, `text`, `localId` | Emoji are used as ticks and crosses in requirement tables, so they carry meaning. `shortName` is the only required attribute |
| `inlineCard` | `⟦card:<attrs.url>⟧`, or `⟦card:⟧` if there is no `url` | `data`, `localId` | A smart link has no text. Its address is its only content |
| `inlineExtension` | `⟦ext:<extensionType>/<extensionKey>⟧` | `parameters`, `text`, `localId` | See macros in 7.8 |
| `mediaInline` | `⟦media:⟧` | All attributes | See media in 7.9 |
| `placeholder` | Nothing | | Template hint text. It is not page content |

Block nodes:

| Node | Contributes | Ignored | Why |
|---|---|---|---|
| `paragraph`, `heading` (inside a body), `codeBlock`, `caption`, `decisionItem` | One block string from its inline content | `localId`, `level`, `language`, block marks such as `alignment` and `indentation` | Alignment, indent and code language are presentation |
| `taskItem` | One block string: `⟦task:<attrs.state>⟧` followed by its inline content | `localId` | Ticking a box is a deliberate change of state, not formatting |
| `blockTaskItem` | `⟦task:<attrs.state>⟧` as its own block string, then its children | `localId` | Same |
| `bulletList`, `orderedList`, `listItem`, `taskList`, `decisionList`, `blockquote`, `panel`, `layoutSection`, `layoutColumn`, `mediaGroup`, `mediaSingle`, `bodiedSyncBlock` | The block strings of its children, in order. Nothing of its own | `order`, `panelType` and other panel attributes, `width`, `layout`, `localId` | These are wrappers. List style, panel colour and column layout are presentation |
| `expand`, `nestedExpand` | `cleanText(attrs.title)` as a block string, then its children | `localId` | The title is text the reader sees |
| `table` | One block string. For each `tableRow` with at least one non-empty cell: `␞`, then for each cell `␟` followed by the cell's block strings joined by one space | Every table, row and cell attribute (`layout`, `width`, `displayMode`, `isNumberColumnEnabled`, `colwidth`, `background`, `colspan`, `rowspan`, `localId`). Header cells and normal cells are treated alike | See tables in 7.7 |
| `extension` | `⟦ext:<extensionType>/<extensionKey>⟧` as its own block string | `parameters`, `text`, `layout`, `localId` | See 7.8 |
| `bodiedExtension` | The same marker as its own block string, then its children | Same | See 7.8 |
| `media` | `⟦media:⟧` | All attributes | See 7.9 |
| `blockCard`, `embedCard` | `⟦card:<attrs.url>⟧`, or `⟦card:⟧` if there is no `url` | Everything else | Same reason as `inlineCard` |
| `syncBlock` | `⟦sync:<attrs.resourceId>⟧` | `localId` | The content lives elsewhere. Only the reference is in the page |
| `rule` | Nothing | | A horizontal line is presentation |
| Any other type | If it has a string `text`: `cleanText(text)`. Else if it has an array `content`: its children. Else `⟦node:<type>⟧` | | New node types must not crash the engine, and must not vanish without a trace |

### 5.3.1 Cases the tables leave open

These rules make every input produce an output. Nothing here throws (section 3).

- **A missing attribute on an allow-listed node becomes the empty string.** Strings are used as they are. A number or boolean is converted with `String(value)`. Anything else (`undefined`, `null`, an object, an array) counts as missing. The result then goes through `cleanText`. Examples: a `mention` with no `id` gives `⟦mention:⟧`, a `status` with no `text` gives `⟦status:⟧`, a `taskItem` with no `state` gives `⟦task:⟧`, an `extension` with no `extensionKey` gives `⟦ext:<extensionType>/⟧`. An `expand` with no `title` contributes no title block, because an empty block string is dropped (5.2 step 3). *Reason:* a deterministic answer for broken input beats an exception that blocks every pin on the page. Two nodes that differ only in which attribute is missing give the same text, and that is accepted.
- **A `heading` with a missing or invalid `level` is a paragraph** (4.1).
- **An unknown block with inline children is one block string.** If at least one child of an unknown block node is an inline node from the first table in 5.3, all its children are read as inline content and concatenated with no separator (5.2 step 2). Otherwise every child is read as a block, as in the "any other type" row.
- **The "any other type" row also covers unknown inline nodes.** An unknown node met where inline content is expected follows the same three steps: a string `text`, else its `content` read as inline content, else `⟦node:<type>⟧` with the type name run through `cleanText`.
- **A `text` node whose `text` is not a string** contributes nothing.

Examples from the fixture page:

```text
Refund approvals are owned by ⟦mention:fixture-account-asha⟧. The policy takes effect on ⟦date:1767225600000⟧.
```

```text
␞␟ID␟Requirement␟Priority␟State␞␟REQ-1␟Customers can pay by card.␟Must␟⟦status:APPROVED⟧
```

### 5.4 Differences that are ignored

| Ignored difference | Why |
|---|---|
| `strong`, `em`, `underline`, `code`, `subsup`, `textColor`, `backgroundColor`, `border`, `fontSize` marks | They change how words look, not which words are there. This is the app's central promise |
| `alignment`, `indentation`, `breakout` marks on blocks | Layout only |
| `link` marks (adding, removing or re-targeting a link on existing text) | Turning a word into a link is the most common "formatting" edit after bold. The cost is in 7.10 |
| `annotation` marks (inline comments) | A comment on a sentence is not a change to the sentence |
| Runs of spaces, tabs, non-breaking spaces, trailing spaces, hard breaks | Whitespace |
| Empty paragraphs and other empty blocks | Whitespace |
| Splitting one paragraph into two, or merging two into one, with the same words | Whitespace (step 3 above) |
| Every `localId`, on every node | Generated identifiers. They say nothing about meaning |
| List style: bullets or numbers, the start number, how deep an item is indented | Presentation. The items and their order still count |
| Panel type and colour, expand open or closed, code block language | Presentation |
| Table width, layout, column widths, cell colours, `colspan` and `rowspan` values, header or normal cell | Presentation. Merging cells also removes a cell node, which is not ignored (7.7) |
| A mention's display name, a status colour | See the table in 5.3 |
| Rows of a table in which every cell is empty | The table version of an empty paragraph |
| The level of a sub-heading inside a pinned section | Outline depth is presentation. If a level change moves the heading out of the section, the body changes and that **is** detected |
| A section's position among its siblings | Sections are matched by path, not by position |

### 5.5 Differences that count as a change

| Counted difference | Why |
|---|---|
| Any added, removed or replaced character that is not whitespace, including punctuation and digits | "30 days" to "14 days" is the kind of edit the app exists to catch |
| Upper and lower case | "MUST" and "must" differ in specifications that use RFC 2119 words |
| The order of words, list items, table rows or sub-sections | Order carries meaning in steps and priorities |
| Adding or removing a list item, a table row with content, a table column, or a table cell | Content was added or removed |
| Moving text from one table cell to another, even past empty cells | In a tick matrix, the column is the meaning |
| Adding or removing a `strike` mark | Struck-through text is treated as deleted. See 7.11 |
| A different person mentioned, a different date, a different status label, a different emoji | These are content |
| Ticking or unticking a task | A deliberate change of state |
| Adding or removing a macro, an image, a smart link or a synced block | Content was added or removed |
| The text of a sub-heading inside a pinned section | It is visible text inside the pinned area |
| An expand title | It is visible text |

---

## 6. Matching and verdicts

### 6.1 The verdicts

| Verdict | Exact meaning | Flag? | What the app should do |
|---|---|---|---|
| `unchanged` | A section with the pinned path exists in the new version and its hash equals the baseline | No | Nothing |
| `changed` | A section with the pinned path and occurrence exists, and its hash differs from the baseline | **Yes** | Flag the issue. Offer the before and after view |
| `renamed` | No section exists at the pinned path and occurrence. A section with the baseline hash exists under the **same parent**, at the same depth, with a different title | No | Update the stored path. Show a quiet note: "Section renamed to X" |
| `moved` | No section exists at the pinned path and occurrence. A section with the baseline hash exists with a **different parent path** (its own title may or may not differ) | No | Update the stored path. Show a quiet note: "Section moved to X" |
| `removed` | No section exists at the pinned path and occurrence, and no section elsewhere has the baseline hash | **Yes** | Flag the issue. Say the section is gone |

`flag` is `true` exactly for `changed` and `removed`.

*Why `renamed` and `moved` do not flag:* the words the issue was built against are all still there. Raising a flag would be the same noise as "watch the page". Whether they should show a visible note is a product decision (open question 5).

*Why `renamed` and `moved` are two verdicts:* the user message differs ("renamed to" or "moved under"), and `docs/testing.md` asks for both.

### 6.2 The matching algorithm

For each pinned section with path `P`, occurrence `k` and baseline hash `H`:

1. Let `samePath` be the sections of `afterDoc` whose path equals `P`, in document order.
2. **If any section in `samePath` has hash `H`: verdict `unchanged`.** If several do, take the one whose occurrence is `k`. If none of them has occurrence `k`, take the first.
3. **Otherwise, if `samePath` has at least `k` sections: verdict `changed`.** The matched section is `samePath[k - 1]`.
4. **Otherwise, if the canonical text behind `H` has at least `MIN_MOVE_MATCH_LENGTH` characters** (7.14; this also excludes `EMPTY_HASH`): collect the sections of `afterDoc` with hash `H`, in document order.
   - If one of them has the same length of path as `P`, and the same path except for the last element: verdict `renamed`. Take the first such section.
   - Otherwise, if the list is not empty: verdict `moved`. Take the first.
5. **In every other case, including when step 4 found no section: `removed`.**

A pin on the introduction (`P = []`) can never be `renamed`, because it has no title.

*Why the path is tried before the hash (steps 2 and 3 before step 4):* two sections can hold the same words, for example "To be decided". Suppose the pinned one is edited and the other is not. Searching by hash first would call the pin `moved` to the other section and hide a real change. Trying the path first gives `changed`, which is right.

*Why step 4 has a length floor:* every empty section has the same hash, and short texts such as "TBD" or "Not applicable" are repeated across a page. "Moved to some other section that says TBD" would be a meaningless answer. The floor is defined and justified in 7.14. The engine measures the canonical text of the **matched** `afterDoc` section, whose hash equals `H`, so no extra field is stored in the pin.

### 6.3 Order of results

`comparePage` returns one `PinVerdict` per input pin, in input order. Two pins may be matched to the same section. That is allowed.

---

## 7. Hard cases, stated honestly

These are the places where a deterministic comparison is wrong or arguable. Each one says what the engine does and what that costs. None of them is hidden from the demo.

### 7.1 Renamed heading

- Body the same, title different: `renamed`, no flag. Tested by case 06.
- A new title can change meaning ("Refund policy" to "Old refund policy"). The engine does not flag it. The note in the panel is the only signal.
- **Renamed and edited in the same version: `removed`.** The engine cannot tell this apart from "deleted, and an unrelated section added". It flags, so nothing is missed, but the message is wrong. This is a known limit and is not in the 12 cases.
- Renaming a **sub-heading** inside a pinned parent section is `changed` for the parent pin, because the sub-heading text is part of the parent's body.
- Renaming an **ancestor** heading gives `moved` for pins below it, because their parent path changed.

### 7.2 Section moved

- Moved under another heading with the same body: `moved`, no flag. Tested by case 07.
- Reordered among its siblings: `unchanged`. The path did not change.
- A change of level that changes the path (level 2 `Refunds` under `Checkout` becomes level 1 `Refunds`): `moved`.
- Moving a section **into** a pinned section changes that pinned section's body. That pin is `changed`.
- Moved and edited in the same version: `removed`, as in 7.1.

### 7.3 Duplicate heading names

- Same title under different parents (`Checkout > Notes`, `Requirements > Notes`): the paths differ, so there is no problem.
- Same path twice (`Edge cases > Example` twice): told apart by `occurrence`. Tested by case 11.
- If a duplicate is inserted or deleted before the pinned one, the occurrence numbers shift. Step 2 of the matching still finds the pinned section by its hash, so the verdict is `unchanged`.
- If the pinned duplicate is deleted and a later duplicate takes its number, the verdict is `changed`, not `removed`. It still flags. The message is slightly wrong.
- **Two sections with the same path and the same content cannot be told apart.** If one of them is edited, a pin on it may report `unchanged`, because its twin still matches. This is a real miss. It needs two identical sections under one parent, which we accept as rare.

### 7.4 Content before the first heading

It is the introduction section with path `[]` (see 4.4). It can be pinned like any section. A page with no headings is all introduction, so a pin on it behaves like "watch the page", minus formatting noise. No acceptance case pins the introduction. Case 05 edits it while it is unpinned.

### 7.5 Lists

- Items and their order count. List style and indent depth do not. Case 10 adds an item.
- Changing the indent of an item can change meaning (a requirement becomes a sub-requirement). The engine does not see it.
- Merging two list items into one with the same words is not detected, for the same reason as merged paragraphs.

### 7.6 Whitespace in code blocks

Whitespace is collapsed everywhere, including code blocks. An indentation-only change in a YAML or Python sample is not detected. Specification pages mostly hold JSON and API examples, where this is harmless. It is a limit all the same.

### 7.7 Tables

- A table is compared cell by cell. Row and cell boundaries are kept, because in a tick matrix the column a tick sits in **is** the meaning. Case 09 edits one cell.
- Adding an empty row is ignored. Adding an empty **column** is a change, because every row gains a cell.
- The `colspan` and `rowspan` values are not interpreted (5.4). Merging two cells removes a cell node, so it usually shows as a change.
- Turning a header row into a normal row is ignored.
- A pin covers the whole section, so any cell edit flags every issue pinned to that section. Pinning a single row is out of scope.

### 7.8 Macros and extensions

A macro appears in ADF as an `extension`, `inlineExtension` or `bodiedExtension` node. The engine records only **which** macro it is (`extensionType/extensionKey`), plus the body of a bodied macro.

- Adding or removing a macro is a change.
- **Changing a macro's parameters is not detected.** Example: a Jira issues macro whose JQL is edited. We ignore `parameters` because we could not confirm which keys inside it are stable between page versions (see Unverified). A generated id in there would raise a false flag on every edit.
- **What a dynamic macro displays is not in the page body at all.** A macro that lists Jira issues or child pages can show different results tomorrow with no page edit. No comparison of page versions can see that.

### 7.9 Images and attachments

Every `media` node contributes the same marker, `⟦media:⟧`. Adding or removing an image is a change. **Replacing one image with another is not detected.** We could not confirm that media ids stay the same between versions, and a false flag on every edit would be worse than this miss.

### 7.10 Links

A `link` mark is ignored, so re-targeting a link under the same words is not detected. A smart link (`inlineCard`) is different. It has no words, so its URL is its content and a new URL is a change. This asymmetry is deliberate. It is also open question 3.

### 7.11 Strike-through

Text with a `strike` mark is left out of the canonical text. Striking a requirement therefore counts as deleting it, and flags. Removing old struck text later changes nothing.

*Reason:* authors often strike a requirement instead of deleting it. Treating that as "formatting" would miss a withdrawn requirement, which is the failure the app exists to prevent. No acceptance case uses strike, so the team can still overrule this without touching a fixture (open question 2).

### 7.12 Mentions, dates and status lozenges

| Node | Detected | Not detected | Risk |
|---|---|---|---|
| Mention | A different person | A person's new display name | None known |
| Date | A different date | | The meaning of `timestamp` is not interpreted, so nothing depends on its unit |
| Status | A different label ("DRAFT" to "APPROVED") | A different colour with the same label | A lozenge used as a progress tracker will flag often. Open question 4 |

### 7.13 Other limits

- **Subscript and superscript are ignored.** "10⁶" written with a `subsup` mark and "106" compare equal.
- **Rewording is a change.** "within 30 days" to "in 30 days" flags. The engine reports that words changed, not whether it matters (ADR 0002).
- **Hashes are not secrecy.** A hash of a short section ("Yes") can be guessed by trying likely texts. Storing hashes keeps page content out of app storage. It does not encrypt it.

### 7.14 A deleted section whose words exist elsewhere (a silent miss)

If a pinned section is **deleted** and another section of the new page has **exactly the same canonical text**, step 4 of 6.2 finds that other section by its hash. The verdict becomes `renamed` or `moved`, and **nothing is flagged**, although the content the issue depends on is gone from its place.

Example: pinned `Checkout > Refunds` is deleted, and `Rollout plan > Notes` happens to hold the same words. The engine reports "moved to Rollout plan > Notes". The engine cannot tell a real move from this coincidence, because a hash says only that the words are equal.

This is a real limit, stated plainly. It is the price of reporting moves without a flag (case 07). It needs two sections with identical text, which is rare for long sections and likely for short ones. So there is one guard:

- **Length floor.** Step 4 accepts a hash match only if the canonical text of the matched section has at least `MIN_MOVE_MATCH_LENGTH` characters. The value is **20** (UTF-16 code units, as `string.length`). Below it the pin is `removed` and flags.
- *Why 20:* repeated stock phrases are short. "TBD" is 3 characters, "Not applicable." is 15, "To be decided" is 13, "Yes" is 3. A full sentence is longer than 20. The value is a judgement, not a measurement, and the team may change it. It lives in one constant, so changing it does not change a hash and needs no `NORMALISER_VERSION` bump.
- *Cost of the guard:* a short section that is really renamed or moved reports `removed` and flags. That is a false flag, not a miss, and the safer error.
- *Checked against the cases:* only cases 06, 07 and 08 reach step 4. The pinned section in all three is `Checkout > Refunds`, whose canonical text is roughly 400 characters (a hand count of the fixture on 15 December 2026, not engine output). No case needs a match shorter than 20. The shortest pinned section in any case, the second `Edge cases > Example` in case 11, is about 53 characters and is found by path, not by step 4. Stage 2 must re-count with the real `normalise` and report any case that falls under 20.
- The guard does **not** remove the miss for long sections. Unit tests for both sides are listed in 8.7.

---

## 8. The 12 acceptance cases

### 8.1 The fixture page

All 12 cases start from **the same page**. Every `before.adf.json` is identical. Only `after.adf.json` differs.

*Reason:* with one base page, the difference between `before` and `after` is exactly the edit in the case description. Nothing else can explain a verdict.

The base page is called "Checkout specification". The text must be exactly as below, because the edits quote it.

| # | Node | Content |
|---|---|---|
| 1 | paragraph | `This page describes how checkout works in the web shop. Read it before you start any checkout work.` |
| 2 | heading 1 | `Checkout` |
| 3 | paragraph | `Checkout starts when a customer opens the basket and ends when the order is confirmed.` |
| 4 | heading 2 | `Payment methods` |
| 5 | paragraph | `The shop must accept the payment methods listed below.` |
| 6 | bulletList | Three items: `Credit and debit cards`, `UPI`, `Net banking` |
| 7 | paragraph | `A customer can save one card for later use.` |
| 8 | heading 2 | `Refunds` |
| 9 | paragraph | `A customer can ask for a refund within 30 days of delivery. The refund covers the item price and the delivery fee.` |
| 10 | paragraph | `Refund approvals are owned by ` + mention (`id: "fixture-account-asha"`, `text: "@Asha Verma"`) + `. The policy takes effect on ` + date (`timestamp: "1767225600000"`) + `.` |
| 11 | orderedList | Three items: `The customer opens the order and selects Request refund.`, `Support reviews the request within 2 working days.`, `The money is returned to the original payment method.` |
| 12 | heading 3 | `Partial refunds` |
| 13 | paragraph | `A partial refund is allowed when only some items are returned.` |
| 14 | heading 1 | `Requirements` |
| 15 | paragraph | `Each requirement has an identifier that issues can refer to.` |
| 16 | table | Header row (`tableHeader` cells): `ID`, `Requirement`, `Priority`, `State`. Then three rows of `tableCell`: (`REQ-1`, `Customers can pay by card.`, `Must`, status `APPROVED` green), (`REQ-2`, `Customers can pay by UPI.`, `Must`, status `APPROVED` green), (`REQ-3`, `Customers can save a card.`, `Should`, status `DRAFT` neutral) |
| 17 | heading 1 | `Edge cases` |
| 18 | heading 2 | `Example` |
| 19 | paragraph | `A customer pays with a card that expires during checkout.` |
| 20 | heading 2 | `Example` |
| 21 | paragraph | `A customer asks for a refund 31 days after delivery.` |
| 22 | heading 1 | `Rollout plan` |
| 23 | paragraph | `The new checkout is released to 10 percent of customers first.` |

Rules for writing the fixture JSON:

- Each file is a bare ADF document: `{ "version": 1, "type": "doc", "content": [ ... ] }`. It is the parsed body, not the REST response around it.
- Every cell of the table holds one `paragraph`. The `State` cells hold a paragraph with one `status` node.
- The base page carries a `localId` on: the table, every `status` node, the `mention` node, at least two headings and at least two paragraphs. Case 04 needs them.
- The base page carries table attributes: `layout`, `width`, and `colwidth` on the header cells. Case 04 changes them.
- Use only node types and attributes found in the published ADF JSON schema (see Sources checked). Do not invent attributes.
- The mention id and all identifiers are made up. Do not paste real account ids or content from a real site.

### 8.2 The pins

| pinId | issueKey | path | occurrence |
|---|---|---|---|
| `P1` | `SPEC-1` | `["Checkout", "Payment methods"]` | 1 |
| `P2` | `SPEC-2` | `["Checkout", "Refunds"]` | 1 |
| `P3` | `SPEC-3` | `["Requirements"]` | 1 |
| `P4` | `SPEC-4` | `["Checkout"]` | 1 |
| `P5` | `SPEC-5` | `["Edge cases", "Example"]` | 1 |
| `P6` | `SPEC-6` | `["Edge cases", "Example"]` | 2 |

Cases 01 to 10 use `P1`, `P2`, `P3`. Case 11 uses `P3`, `P5`, `P6`. Case 12 uses `P1`, `P2`, `P3`, `P4`.

Note that `P2` covers `Partial refunds` too, because sub-sections belong to their parent (4.2).

### 8.3 The cases

In the tables below, **F** marks a formatting-only case. These are the cases covered by the "zero flags" rule.

| No. | Slug | The edit | Pins | Expected verdict per pin | Issues flagged |
|---|---|---|---|---|---|
| 01 | `edit-sentence-in-pinned-section` | In `Checkout > Refunds`, change `within 30 days of delivery` to `within 14 days of delivery`. | P1, P2, P3 | P1 `unchanged`, P2 `changed`, P3 `unchanged` | SPEC-2 |
| 02 **F** | `bold-italic-colour-only` | Marks only, no text change. Payment methods: bold `must` (this splits one text node into three), italic `UPI`. Refunds: underline and text colour on `30 days`, `code` mark on `Request refund`, centre-align the first paragraph. Requirements: bold all four header cells. | P1, P2, P3 | all `unchanged` | none |
| 03 **F** | `whitespace-and-paragraph-breaks` | Whitespace only. Payment methods: two spaces between `must` and `accept`, three trailing spaces after `listed below.`, an empty paragraph after the bullet list. Refunds: the space in `30 days` becomes a non-breaking space (U+00A0), and the first paragraph is split into two paragraphs after `delivery.`. Requirements: in the REQ-1 cell, the space between `pay` and `by` becomes a hard break. | P1, P2, P3 | all `unchanged` | none |
| 04 **F** | `volatile-and-presentational-attributes` | No visible text change. Every `localId` gets a new value. Table `layout` and `width` change, header `colwidth` values change, one header cell gains a `background`. The mention's `text` becomes `@Asha V.` with the same `id`. The `DRAFT` status colour changes from `neutral` to `yellow`. An `annotation` mark (inline comment) is added to `within 30 days`, which splits that text node into three. | P1, P2, P3 | all `unchanged` | none |
| 05 | `edit-and-add-unpinned-sections` | Three edits, all outside the pinned sections. Rollout plan: `10 percent` becomes `25 percent`. Introduction: `Read it before you start any checkout work.` becomes `Read it before you start.`. A new level 2 section `Gift cards` with the paragraph `Gift cards are not accepted at launch.` is inserted between `Payment methods` and `Refunds`. | P1, P2, P3 | all `unchanged` | none |
| 06 | `rename-pinned-heading` | The heading `Refunds` becomes `Refunds and returns`. Nothing else changes. | P1, P2, P3 | P1 `unchanged`, P2 `renamed` to `["Checkout", "Refunds and returns"]`, P3 `unchanged` | none |
| 07 | `move-section-under-another-heading` | The whole `Refunds` section (heading, body and its `Partial refunds` sub-section) is cut from under `Checkout` and pasted at the end of `Rollout plan`. Heading levels stay 2 and 3. | P1, P2, P3 | P1 `unchanged`, P2 `moved` to `["Rollout plan", "Refunds"]`, P3 `unchanged` | none |
| 08 | `delete-pinned-section` | The whole `Refunds` section (heading, body and its `Partial refunds` sub-section) is deleted. | P1, P2, P3 | P1 `unchanged`, P2 `removed`, P3 `unchanged` | SPEC-2 |
| 09 | `table-cell-edit` | In the requirements table, the `Priority` cell of `REQ-3` changes from `Should` to `Must`. | P1, P2, P3 | P1 `unchanged`, P2 `unchanged`, P3 `changed` | SPEC-3 |
| 10 | `list-item-added` | In `Payment methods`, a fourth bullet `Wallets` is added after `Net banking`. | P1, P2, P3 | P1 `changed`, P2 `unchanged`, P3 `unchanged` | SPEC-1 |
| 11 | `duplicate-headings-edit-second` | In the **second** `Edge cases > Example`, `31 days` becomes `45 days`. The first `Example` is untouched. | P3, P5, P6 | P3 `unchanged`, P5 `unchanged`, P6 `changed` | SPEC-6 |
| 12 | `subsection-edit-flags-parent-pins` | In `Checkout > Refunds > Partial refunds`, `only some items are returned` becomes `at least one item is returned`. | P1, P2, P3, P4 | P1 `unchanged`, P2 `changed`, P3 `unchanged`, P4 `changed` | SPEC-2, SPEC-4 |

### 8.4 Why each case is in the set

| No. | What it proves | The mistake it catches |
|---|---|---|
| 01 | A real edit flags the pinned section and only that one | Flagging every pin on the page (the "watch the page" behaviour) |
| 02 | Marks are ignored, even when they split a text node | Hashing the raw JSON. Joining text nodes with a space |
| 03 | Whitespace, empty blocks and paragraph breaks are ignored | Treating each paragraph as a separate unit. Missing the non-breaking space |
| 04 | Attributes outside the allow-list are never read | A deny-list that forgot an attribute |
| 05 | Edits outside a pin do not flag. A new section between two pins does not change either | Matching sections by position. Getting the end of a section wrong |
| 06 | A rename is reported as a rename | Reporting `removed`. Including the section's own heading in its hash |
| 07 | A move is reported as a move, with its sub-section | Reporting `removed`. Including absolute heading levels or paths in the hash |
| 08 | A deleted section flags as `removed` | Reporting `unchanged` because nothing was found to compare |
| 09 | A one-word change in a table cell is detected | Skipping tables. Comparing only paragraphs |
| 10 | An added list item is detected | Skipping lists. Reading only the first item |
| 11 | Two sections with the same path are told apart | Keying sections by path alone, so one overwrites the other |
| 12 | A sub-section belongs to its parents, and a sibling is not affected | Ending a section at the next heading of any level |

### 8.5 The pass line

A **case is correct** when all of these hold:

1. Every pin's `verdict` equals the expected verdict.
2. For every pin listed in `newPaths`, the returned `newPath` equals the expected path.
3. The set of flagged issues equals `flaggedIssues`. An issue is flagged when at least one of its pins has `flag: true`.

The **suite passes** when both of these hold:

- At least **10 of 12** cases are correct.
- **No pin is flagged in any formatting-only case** (02, 03, 04). One flag there fails the suite, even at 11 of 12.

*Reason for the second rule:* a missed edge case is a limit we can state in the README. A flag on a bold-only edit breaks the one promise that makes the app better than a page watcher.

**One rule decides the exit code.** The scorecard test (9.6) applies the pass line above and nothing else. A single case that is not correct is reported loudly, with the case name and every problem, through `t.diagnostic` and in the scorecard, but it **does not by itself fail the run**. At 10 of 12 the run is green and the two misses are printed. Real errors still fail their own test: a case folder that cannot be read or parsed, an engine that cannot be loaded, and an engine that throws any error other than `not implemented`. *Reason:* the contract had two rules, "every case must pass" (9.6 as first written) and "10 of 12" (this section). The runner enforced both, so the 10-of-12 allowance could never be used. This is **decided by default, team may overrule.** Overruling means choosing a line, for example "all 12", and writing it here and in 9.6 in one pull request.

### 8.6 The baseline to beat

"Watch the page" flags every pinned issue on every edit. On this suite that is 37 flags (3 pins in each of cases 01 to 11, and 4 in case 12). The expected number is 7. So the baseline raises 30 flags that nobody needs, and gets 0 of 12 cases correct. The runner should compute and print these numbers from the fixtures, not hard-code them.

### 8.7 What the 12 cases do not cover

These rules have no acceptance case. They need unit tests in stage 2.

**Write these first** (they are the places most likely to be wrong, and none has a fixture):

1. **Reorder sub-sections.** Swap `Payment methods` and `Refunds` under `Checkout`, text unchanged. A pin on a sub-section (`Checkout > Refunds`) is `unchanged`. A pin on the parent (`Checkout`) is `changed`, because the order of sub-sections is part of the parent's body (5.5).
2. **Rename plus edit.** Rename `Refunds` and change one word in its body. The verdict is `removed` and the issue flags (7.1). The test records the known wrong message.
3. **Heading level change.** Change `Refunds` from level 2 to level 1. The pin becomes `moved`, with `newPath` `["Refunds"]` (7.2). Also change the level of a sub-heading inside a pinned parent without changing its text. The parent pin stays `unchanged` (5.4).
4. **Introduction pin.** Pin `[]`. An edit to the introduction gives `changed`. An edit elsewhere gives `unchanged`. A page with no headings is one introduction section. A pin on `[]` is never `renamed` (6.2).
5. **Revert to the pinned text.** Compare the same baseline against version 2 (edited, `changed`) and version 3 (text restored, `unchanged`). The flag clears with no extra code (3.5).
6. **Silent miss: deleted section, identical text elsewhere (7.14).** Delete a pinned section of at least `MIN_MOVE_MATCH_LENGTH` characters while another section keeps identical canonical text. Assert the verdict is `moved` or `renamed` and `flag` is `false`. The test documents the limit. A second test pins a section shorter than the floor, deletes it, and keeps an identical short section elsewhere. Assert `removed` and `flag: true`.

**Also needed:**

- a page with no headings;
- strike-through, links, smart links, macros, images, tasks, emoji;
- a changed mention, date or status label (case 04 only covers the parts that are ignored);
- the undefined-output rules in 5.3.1: a missing attribute, a heading with a missing or invalid level, an unknown block with inline children, an unknown inline node;
- headings inside layouts, panels and table cells;
- `comparePage` with `beforeDoc = null` and stored hashes.

---

## 9. Fixture layout and test runner

### 9.1 Folders

```text
specpin/test/acceptance/
  cases/
    01-edit-sentence-in-pinned-section/
      before.adf.json
      after.adf.json
      pins.json
      expected.json
    02-bold-italic-colour-only/
    03-whitespace-and-paragraph-breaks/
    04-volatile-and-presentational-attributes/
    05-edit-and-add-unpinned-sections/
    06-rename-pinned-heading/
    07-move-section-under-another-heading/
    08-delete-pinned-section/
    09-table-cell-edit/
    10-list-item-added/
    11-duplicate-headings-edit-second/
    12-subsection-edit-flags-parent-pins/
  fixtures.test.js     checks the fixtures themselves; passes in stage 1
  run.test.js          runs the engine against the fixtures (the acceptance runner)
```

The folder name is `NN-slug`, with `NN` and `slug` exactly as in section 8.3. Each folder is complete on its own. Do not share files between cases.

### 9.2 `before.adf.json` and `after.adf.json`

A bare ADF document, as described in 8.1. `before.adf.json` is the same in all 12 folders.

### 9.3 `pins.json`

```json
{
  "page": {
    "id": "fixture-page-1",
    "title": "Checkout specification",
    "beforeVersion": 1,
    "afterVersion": 2
  },
  "pins": [
    { "pinId": "P1", "issueKey": "SPEC-1", "path": ["Checkout", "Payment methods"], "occurrence": 1 },
    { "pinId": "P2", "issueKey": "SPEC-2", "path": ["Checkout", "Refunds"], "occurrence": 1 },
    { "pinId": "P3", "issueKey": "SPEC-3", "path": ["Requirements"], "occurrence": 1 }
  ]
}
```

| Field | Type | Rule |
|---|---|---|
| `page` | object | Information for the reader. The engine does not use it. The same in every case |
| `pins` | array | At least one entry. Order is kept in the output |
| `pins[].pinId` | string | Unique within the file. Use the ids from 8.2 |
| `pins[].issueKey` | string | The issue that owns the pin |
| `pins[].path` | array of strings | Heading path in `before.adf.json`. Must exist there |
| `pins[].occurrence` | integer, 1 or more | Always written out, even when it is 1 |

There is **no `hash` field** in fixtures. The hashing code does not exist yet, and a hash typed by hand would be a guess. The runner passes each pin to `comparePage` as `{ pinId, path, occurrence }`, and the engine computes the baseline from `before.adf.json`.

### 9.4 `expected.json`

```json
{
  "case": "06-rename-pinned-heading",
  "edit": "The heading 'Refunds' becomes 'Refunds and returns'. Nothing else changes.",
  "formattingOnly": false,
  "verdicts": {
    "P1": "unchanged",
    "P2": "renamed",
    "P3": "unchanged"
  },
  "newPaths": {
    "P2": ["Checkout", "Refunds and returns"]
  },
  "flaggedIssues": [],
  "reason": "The body under the heading is the same, so the baseline hash is found under the same parent with a new title."
}
```

| Field | Type | Rule |
|---|---|---|
| `case` | string | Equal to the folder name |
| `description` | string | Optional short label for people. No other extra keys are allowed |
| `edit` | string | The edit, in one or two plain sentences |
| `formattingOnly` | boolean | `true` only for cases 02, 03 and 04 |
| `verdicts` | object | One key per `pinId` in `pins.json`, no more and no fewer. Each value is one of the five verdicts |
| `newPaths` | object | One key for every pin whose verdict is `renamed` or `moved`, and no others. The value is the expected new path. `{}` when there are none |
| `flaggedIssues` | array of strings | The issue keys expected to be flagged, sorted. Must equal the issue keys of the pins whose verdict is `changed` or `removed` |
| `reason` | string | Why this is the right answer, in one or two sentences |

`flaggedIssues` repeats what `verdicts` already says. That is on purpose. `docs/testing.md` asks each case to record the issues flagged, and the fixture check below proves the two agree.

### 9.5 `fixtures.test.js`: checks that pass in stage 1

These tests do not call the engine. They guard the fixtures against typing mistakes.

- There are exactly 12 case folders, with the names in 9.1.
- Each folder has exactly the four files, and each one parses as JSON.
- Each `before.adf.json` and `after.adf.json` is an object with `version: 1`, `type: "doc"` and an array `content`.
- All 12 `before.adf.json` files are deeply equal.
- In every case, `after.adf.json` is not deeply equal to `before.adf.json`.
- `pins.json` and `expected.json` have the shapes in 9.3 and 9.4.
- `verdicts` has the same keys as the pins. Every value is in the verdict list.
- `newPaths` has a key exactly for the `renamed` and `moved` pins.
- `flaggedIssues` equals the issue keys of the `changed` and `removed` pins.
- `formattingOnly` is `true` for cases 02, 03 and 04 only. In those cases every verdict is `unchanged`.
- `pins.json` `page` equals exactly the object in 9.3 (`id`, `title`, `beforeVersion`, `afterVersion`, no other keys).
- Every pin has exactly the keys `pinId`, `issueKey`, `path`, `occurrence`.
- The pin ids of each case are exactly those in 8.2 (cases 01 to 10: `P1`, `P2`, `P3`. Case 11: `P3`, `P5`, `P6`. Case 12: `P1`, `P2`, `P3`, `P4`), and each pin matches its row in 8.2.
- Each pin's `path` exists in `before.adf.json`. The check walks the top-level headings with a small stack, as 4.3 describes, and does not call the engine.

### 9.6 `run.test.js`: the runner

For each case folder, in order:

1. Read the four files.
2. Call `comparePage(before, after, pins.map(({ pinId, path, occurrence }) => ({ pinId, path, occurrence })))`.
3. Decide whether the case is correct, using 8.5. If it is not, report every problem with `t.diagnostic` and print it, but do not fail the test (see the rule below).

Then one final test, the **scorecard**, applies the pass line in 8.5 and prints a summary such as:

```text
SpecPin acceptance: 11/12 cases correct (pass line: 10)
Flags on formatting-only edits: 0 (must be 0)
Page-watch baseline: 37 flags raised, 30 not needed
RESULT: PASS
```

**What fails the run.** Only the scorecard test decides, using the pass line in 8.5: at least 10 of 12 cases correct, zero flags on formatting-only cases, and exactly 12 case folders. A case that is merely wrong does not fail its own test. This rule is **decided by default, team may overrule** (see 8.5). A case folder that cannot be read, an engine that cannot be loaded, and any engine error other than `not implemented` do fail their own test.

**While the engine is a stub.** If `comparePage` throws an error whose message is exactly `not implemented`, the runner marks that test as `todo` (`t.todo('engine not implemented')`) and does not count it as a failure. The summary then reads `ENGINE NOT IMPLEMENTED: 0/12 evaluated`.

- **Partly implemented is a failure.** The scorecard is `todo` only when **all** cases throw `not implemented`. If some but not all do, the scorecard fails with the message "engine is partly implemented: N of 12 cases still throw not implemented". *Reason:* a half-built engine that reports green hides unfinished work.
- **`SPECPIN_STRICT=1`** turns the stub allowance off. A case that throws `not implemented` fails, and the scorecard reports FAIL. Use it in CI on any branch that claims the engine is done, and locally before opening the stage 2 pull request. Without it, `npm test` stays green while the engine is a stub.

*Reason:* `CONTRIBUTING.md` says `main` must always pass its tests. Stage 1 has no engine, so twelve red tests would block the merge for no useful reason. `todo` keeps the gap visible in the output without failing the run. Any other error, and any wrong verdict, is a normal failure. Whether the team prefers red tests is open question 8.

### 9.7 The `test` script

Add this one line to `scripts` in `specpin/package.json`:

```json
"test": "node --test \"test/**/*.test.js\""
```

- The explicit pattern runs only files ending in `.test.js`. Node's default pattern would also run every helper file under `test/`.
- Use Node 22 or 24. On this machine: `export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`.
- Node prints a `MODULE_TYPELESS_PACKAGE_JSON` warning, because `package.json` has no `"type"` field. It is harmless. Checked with Node 24.24.0 on 15 December 2026: ES module test files run, and a `todo` test gives exit code 0. Do not add `"type": "module"` in stage 1. Its effect on the Forge build is not verified.

---

## 10. Data model

This is an outline for stage 3. Nothing here is built in stage 1. It follows ADR 0004: store hashes, not page text.

### 10.1 What the app must be able to look up

| Who asks | Question | Needs |
|---|---|---|
| Issue panel | "What is this issue pinned to, and is it flagged?" | Look up by issue |
| Page-updated handler | "Which issues are pinned to this page?" | Look up by page |
| Page byline | "How many pinned issues did the last edit affect?" | Look up by page |

### 10.2 Where it is stored: Forge Key-Value Store

**Decision: the pin record lives in the Forge Key-Value Store (KVS). It is the only source of truth.**

| Option | Look up by issue | Look up by page | Verdict |
|---|---|---|---|
| Jira issue property | Easy: one REST call | Hard. It needs a JQL search over an indexed property. We expect that to need an extra manifest module (see Unverified), and it puts a Jira search inside the page handler | Not the main store |
| Forge KVS | Easy: get by key | Easy: query keys by prefix | **Chosen** |
| Forge Custom Entities | Easy with an index | Easy with an index | More power than we need. Needs entity definitions in the manifest |

More reasons against the issue property as the main store:

- Its value is capped at 32,768 (see 10.5). KVS allows 240 KiB.
- Anyone who can edit the issue can overwrite an issue property through the REST API. A pin's baseline should not be editable that way.
- The handler reacts to a Confluence event. Keeping its reads in app storage avoids a dependency on Jira search to answer a Confluence question.

A small **copy** of the state in an issue property could still be useful, so that JQL can find flagged issues. That is open question 7. If it is added, it is written after the KVS record and is never read back as truth.

### 10.3 Keys

| Key | Value | Used by |
|---|---|---|
| `pin:<issueId>` | The pin record (10.4) | Issue panel |
| `page:<pageId>:<issueId>` | `{ "issueId": "<issueId>" }` | Handler and byline, with a prefix query on `page:<pageId>:` |

- Use the numeric **issue id**, not the issue key. A key such as `SPEC-2` changes when an issue moves to another project. The id does not.
- One small index entry per page-and-issue pair, not one list per page. *Reason:* a shared list needs read, change, write. Two people pinning to the same page at the same moment would lose one update. Separate keys cannot collide.
- Write or delete both keys together. A KVS transaction is the preferred route once its API is verified. If the two writes cannot be made atomic, **create** by writing `page:` first and `pin:` second, and **unpin** by deleting `pin:` first and `page:` second. *Reason:* the worst failure is a pin the panel shows but the handler never checks, because a change is then missed silently. With this order a half-finished write leaves only a `page:` entry with no pin record. The handler must ignore an index entry whose pin record is missing or points at another page.
- Keys use only letters, digits and `:`. That fits the KVS key rule in 10.5.
- This layout allows **one page per issue**. Allowing several pages would change the first key to `pin:<issueId>:<pageId>` (open question 6).

### 10.4 The pin record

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
      "hash": "<64 hex characters>",
      "verdict": "unchanged",
      "currentHash": "<64 hex characters>"
    }
  ],
  "state": "current",
  "lastCheckedVersion": 7,
  "changedInVersion": null
}
```

| Field | Meaning |
|---|---|
| `schemaVersion` | Version of this record shape. Lets later code migrate old records |
| `issueId`, `issueKey` | The pinned issue. `issueKey` is for display only and may go stale |
| `pageId` | The Confluence page |
| `pinnedVersion` | Page version number at pin time. The before view fetches this version |
| `normaliserVersion` | `NORMALISER_VERSION` when the hashes were computed |
| `pinnedAt`, `pinnedBy` | Audit fields |
| `sections[].pinId` | Unique within the record |
| `sections[].pinnedPath` | Path at pin time. Never changes |
| `sections[].path`, `occurrence` | Where the section is now. Updated after every verdict except `removed`. The quiet note for a rename or move is shown whenever `path` differs from `pinnedPath` (`data-model.md` 4.2) |
| `sections[].hash` | The baseline. Never changes until the user re-pins |
| `sections[].verdict` | The latest verdict |
| `sections[].currentHash` | The section's hash in `lastCheckedVersion`, or `null` if removed |
| `state` | `current`, `changed` or `acknowledged` |
| `lastCheckedVersion` | The newest page version compared so far |
| `changedInVersion` | The page version in which a flag was first raised, or `null` |

Rules that follow from the platform:

- **Events can repeat or arrive out of order.** The handler skips an event whose version is lower than `lastCheckedVersion`. Running the same event twice gives the same record.
- **After every verdict except `removed`, set `path` and `occurrence` from `newPath` and `newOccurrence`.** Otherwise a new section created later at the old path would be read as `changed`, and a shifted duplicate number would stay stale.
- **If `normaliserVersion` differs from the engine's `NORMALISER_VERSION`,** the stored hashes are not comparable. Do not compare them. Fetch the page at `pinnedVersion`, find each section by `pinnedPath`, recompute `hash`, and then compare. This costs one extra REST call, once per pin.
- **The only page text stored is the heading path.** ADR 0004 allows this. Section bodies are never stored.
- **Never store tokens, user email addresses or page bodies in this record.**

### 10.5 Size limits to respect

| Limit | Value | Source | What we do |
|---|---|---|---|
| KVS key length | 500 characters | Forge limits page | Our keys are under 50 |
| KVS key format | Must match `/^(?!\s+$)[a-zA-Z0-9:._\s-#]+$/` | Forge limits page | Letters, digits and `:` only |
| KVS value size | 240 KiB per value | Forge limits page | Cap a pin at 20 sections. A record is then a few KB |
| KVS object depth | 31 levels | Forge limits page | The record is 3 levels deep |
| KVS query page size | 10 by default. Maximum 100 in the `limit` section, but a code comment on the same page says "20" | Forge KVS query page | Page through results with the cursor and do not assume more than 10 per page. Test the real maximum before relying on either number (13). Do not store cursors |
| KVS query filter | Only `beginsWith` on the key | Forge KVS query page | This is why the index is built into the key |
| KVS transaction | 25 operations, 4 MB | Forge limits page | We need 2 |
| Jira issue property key | 255 characters | Jira REST API specification | Only matters if the mirror in open question 7 is built |
| Jira issue property value | 32,768. The specification says "characters" in one place and "bytes" in another | Jira REST API specification | Treat it as bytes, the stricter reading. A mirror would hold under 1 KB |

A heading title has no documented length limit that we found. Truncate nothing. A path is compared as stored.

---

## 11. Open questions for the team

Each question has the default this contract uses, so stage 2 is not blocked. Changing a default means changing this document first.

1. **Does a section include its sub-sections?** Default: yes (4.2). The other choice is simpler to explain but misses edits below a pinned parent. Case 12 encodes the default.
2. **Is strike-through a deletion?** Default: yes (7.11). No fixture depends on it.
3. **Should a re-targeted link flag?** Default: no (7.10). Saying yes means that adding a link to existing words also flags.
4. **Should a changed status lozenge or a ticked task flag?** Default: yes. If pinned sections often hold progress trackers, this will be noisy.
5. **What does the user see for `renamed` and `moved`?** Default: no flag, a quiet note, and the stored path is updated. Should a renamed heading flag instead?
6. **One page per issue, or several?** Default: one. It changes the key layout in 10.3, so decide before stage 3.
7. **Mirror the state into a Jira issue property?** It would let JQL and automation find flagged issues. It adds a second write that can fail. Default: no.
8. **`todo` or red tests while the engine is a stub?** Default: `todo` (9.6), so `main` stays green.
9. **What do Acknowledge and Re-pin each do to the baseline?** Proposal: Re-pin replaces `hash` and `pinnedVersion` with the current ones. Acknowledge keeps the baseline and records which `currentHash` was seen, so the same change does not flag twice. The engine does not depend on the answer.
10. **Accept ADR 0003 and ADR 0004?** Both are still "Proposed". This contract is built on them.
11. **Update the older documents?** This contract differs from them in four places:
    - `docs/testing.md` described a fixture with three sections and three issues. The fixture here has ten sections and six pins.
    - `docs/testing.md` listed "reorder sections" and "revert to the pinned text" as cases. Here they are unit tests (8.7), to make room for duplicates, lists and parent pins.
    - `docs/testing.md` said the table cell result is "to be decided". It is decided: `changed`.
    - `docs/architecture.md` listed four outcomes. There are five verdicts here, with `renamed` and `moved` separate.

    Both documents were updated to match in stage 1 and now link here.
12. **Is there a cap on sections per pin?** Default: 20, to keep records small and the panel readable.

---

## 12. Sources checked

All read on 15 December 2026.

| What | Where | Used for |
|---|---|---|
| ADF structure: root node, node lists, how marks attach | <https://developer.atlassian.com/cloud/jira/platform/apis/document/structure/> | Section 2, 5.3 |
| `heading` node: `level` 1 to 6, optional `localId`, inline content | <https://developer.atlassian.com/cloud/jira/platform/apis/document/nodes/heading/> | Section 4 |
| `table` node attributes | <https://developer.atlassian.com/cloud/jira/platform/apis/document/nodes/table/> | 5.3, 7.7 |
| `mention` node: `id` required, `text` optional | <https://developer.atlassian.com/cloud/jira/platform/apis/document/nodes/mention/> | 5.3, 7.12 |
| `date` node: `timestamp` is a string, unit not stated | <https://developer.atlassian.com/cloud/jira/platform/apis/document/nodes/date/> | 5.3, 7.12 |
| `status` node: `text` and `color` required | <https://developer.atlassian.com/cloud/jira/platform/apis/document/nodes/status/> | 5.3, 7.12 |
| ADF JSON schema, `@atlaskit/adf-schema` 57.7.85, `json-schema/v1/full.json` | <http://go.atlassian.com/adf-json-schema> | Every node type, attribute and "which node may contain which" statement in sections 4 and 5 |
| Jira issue property limits and permissions | Jira Cloud REST API v3 OpenAPI file, operation "Set issue property": <https://developer.atlassian.com/cloud/jira/platform/swagger-v3.v3.json> | 10.2, 10.5 |
| Forge KVS limits | <https://developer.atlassian.com/platform/forge/limits-kvs-ce/> | 10.5 |
| Forge KVS query: `beginsWith`, page size, cursors | <https://developer.atlassian.com/platform/forge/runtime-reference/storage-api-query/> | 10.3, 10.5 |
| Confluence page events: payload fields, scope | <https://developer.atlassian.com/platform/forge/events-reference/confluence/> | 10.4 |
| Node behaviour: ES modules without `"type"`, `--test` pattern, `todo` exit code | Run locally with Node 24.24.0 | 9.6, 9.7 |

One warning from the structure page itself: marks and nodes in the JSON schema "may not be valid in this implementation". The schema says what is *possible* in ADF. It does not say what Confluence actually *sends*.

---

## 13. Unverified

Nothing below was confirmed. Treat each line as an assumption until someone checks it on the development site or in official documentation. None of the 12 expected verdicts depends on any of them, because the fixtures are hand-written.

**About what Confluence really returns**

- That `atlas_doc_format` bodies from Confluence follow the same published schema for every node. The node pages we read sit under the Jira documentation.
- That the fixtures look like a real page. They are hand-written from the schema, not exported. **Stage 2 should export one real page and run `sectionise` on it.**
- Whether `body.atlas_doc_format.value` is always a JSON string. The spike code treated it as one.
- Whether Confluence writes `localId` on headings, paragraphs and tables, and whether it changes them between versions. The engine ignores them either way.
- Whether pages with column layouts arrive as `layoutSection` and `layoutColumn` nodes. Rule 4.1 assumes so.
- The shape of `attrs.parameters` on macros, and whether it holds ids that change between versions. This is why parameters are ignored (7.8).
- Whether `media` ids are stable between versions of a page. This is why they are ignored (7.9).
- Whether Confluence fills in a mention's `text`, and whether it stores status text as typed or in upper case.
- The unit of a date's `timestamp`. The documentation example has 10 digits. The fixture uses 13. The engine does not interpret it.
- Whether the editor inserts zero-width characters. Rule 5.2 removes four of them as a precaution.
- What `syncBlock`, `bodiedSyncBlock`, `multiBodiedExtension` and `extensionFrame` look like on a real page. The last two are named on the structure page but are absent from the schema file we read. They fall under the "any other type" rule.
- Whether adding an inline comment creates a new page version or sends `avi:confluence:updated:page`. The events page does not say.
- How long Confluence keeps old page versions. ADR 0004 already lists this risk.

**About Forge**

- That `node:crypto` is available in the Forge `nodejs24.x` runtime. We expect it to be, since the runtime is Node. Check with one deploy in stage 2.
- The time limit of a function called by a product event trigger. The limits page we read did not list it.
- Whether KVS reads and prefix queries see a write immediately.
- The exact KVS transaction API. The limits page confirms that transactions exist. We did not read the API page.
- The manifest scope needed for KVS (expected: `storage:app`) and the package name to install (`@forge/kvs` is the one used in the query documentation).
- Whether adding `"type": "module"` to `specpin/package.json` affects the Forge build.
- Whether the engine's relative imports with `.js` extensions bundle cleanly under Forge (section 3 calls this expected, not verified). Existing code imports `./resolvers` without an extension.
- Whether the real KVS query page maximum is 100 or 20 (10.5).
- Whether two people pinning to the same page at the same moment, or a pin edit that races the page-updated handler, can lose a write to the same `pin:` record. See `data-model.md` section 9.

**About Jira**

- Whether the issue property value limit is 32,768 characters or bytes. The specification says both.
- That a JQL search over an issue property needs a `jira:entityProperty` module in the manifest. Section 10.2 assumes so. It only matters if open question 7 is answered "yes".
