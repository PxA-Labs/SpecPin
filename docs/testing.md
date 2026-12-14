# Testing

## Strategy

| Level | What it covers | How it runs | State |
|---|---|---|---|
| Fixture checks | The 12 case folders are well formed and agree with the contract | `npm test` in `specpin/` | Written, passing |
| Unit tests | Section splitter, normaliser, comparison and matching, plus the list in contract 8.7 | `npm test` in `specpin/`, no Forge needed | Not written yet (stage 2) |
| Acceptance suite | 12 page edits with the expected verdicts and flagged issues | Unit-level, driven from fixture pages | Runner written, `todo` until the engine exists |
| Integration checks | Event delivery, REST calls, storage, on a real site | `forge deploy`, then `forge logs` | Two day-1 checks passed |
| Manual click-through | Issue panel, byline item, first-run flow | A person on the development site | Not started |
| Clean-install test | Install from the written guide on a second empty site | A person who did not write the code | Not started |

## The acceptance suite

> **Source of truth:** [`docs/contracts/README.md`](contracts/README.md). It defines the fixture page, the pins, the 12 cases, the pass line and the runner. If this page disagrees with it, the contract wins.

The suite is the app's central claim made checkable. It was written and committed **before** the comparison code, so the expected results cannot be adjusted to fit the implementation. Fixtures and `expected.json` files are not edited to make a test pass.

**Fixture:** one page, "Checkout specification", with ten sections (including two with the same heading path, a list, an ordered list and a requirements table). Six pins on four to six issues; each case uses three or four of them (contract 8.1 to 8.2).

**Verdicts:** five, not four: `unchanged`, `changed`, `renamed`, `moved`, `removed`. A flag is raised only for `changed` and `removed`.

**The 12 cases** (contract 8.3). **F** marks formatting-only cases:

| No. | Edit | Expected |
|---|---|---|
| 01 | Change a sentence in one section | Only that section's issue is flagged |
| 02 F | Bold, italic, colour, underline, code marks | Nothing flagged |
| 03 F | Whitespace, empty paragraph, split paragraph, hard break | Nothing flagged |
| 04 F | New `localId`s, table layout and widths, mention name, status colour, inline comment | Nothing flagged |
| 05 | Edit unpinned sections and add a new section between two pins | Nothing flagged |
| 06 | Rename a pinned heading | `renamed`, not flagged |
| 07 | Move a pinned section under another heading | `moved`, not flagged |
| 08 | Delete a pinned section | `removed`, flagged |
| 09 | Edit one table cell | `changed`, flagged |
| 10 | Add a list item | `changed`, flagged |
| 11 | Edit the second of two same-path sections | Only the pin on the second is flagged |
| 12 | Edit a sub-section | The sub-section pin's parent pins are flagged, siblings are not |

**Reorder and revert are unit tests, not cases.** "Reorder sections" and "revert to the pinned text" are in the stage 2 unit tests (contract 8.7) together with rename plus edit, heading level change and a pin on the introduction.

**Baseline for comparison:** "watch the page" flags every pinned issue on every edit. On this suite that is 37 flags where 7 are expected. The runner computes both numbers from the fixtures.

**Pass line** (contract 8.5): at least 10 of 12 cases correct, and no flag on any formatting-only edit (02, 03, 04). The scorecard test decides the exit code. A single miss is printed but does not fail the run by itself. Below the line the app is no better than a page notifier.

**Running it:** from `specpin/`, `npm test`. While the engine is a stub, the acceptance cases are `todo` and the run is green. `SPECPIN_STRICT=1 npm test` turns that off and fails until the engine passes. A partly built engine always fails.

**Report misses.** Cases the app gets wrong are listed in the README and shown in the demo, not hidden. Known silent misses, such as a deleted section whose text appears elsewhere, are in contract 7.

## What cannot be tested automatically

- UI Kit rendering. Agents and unit tests cannot see the screen; a person must check each surface.
- Event timing. Delivery can take up to 3 minutes and is not guaranteed in order.
- Behaviour on a site without Rovo.

## Before merging

- Unit tests and lint pass.
- For manifest or backend changes: deployed to development and checked through logs or the UI.
- For UI changes: a screenshot or a short description of what was clicked, in the pull request.
