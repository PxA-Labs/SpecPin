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

## Manual click-through (UI Kit)

UI Kit screens cannot be unit-tested. The logic behind them (`src/frontend/shared/view-model.js`) is, in `test/app/ui/`. After each deploy to the development site, a person follows this list and notes any step that does not behave as written. Use two test accounts: one who can edit the issue and view the page, and one who can view the issue but not the page.

1. **Pin.** Open a Jira issue, add the SpecPin panel. Paste a Confluence page address. Click "Load sections". Tick two sections. The count reads "2 of 20 selected". Click "Pin 2 sections". The banner reads "Pinned sections are unchanged" and both rows show "Unchanged".
2. **Bad input.** Paste an address from another site: "That address is for another site." appears and "Load sections" is disabled. Paste plain words: the panel shows the page-address error and the form stays.
3. **Edit a pinned section.** In Confluence, change a sentence in a pinned section and publish. Wait up to 3 minutes. Reload the issue: the banner reads "A pinned section changed" and that row shows a bold red "Changed". The other row is unchanged.
4. **Check now.** If the flag has not appeared after 3 minutes, click "Check now". The flag appears.
5. **Acknowledge.** Click "Acknowledge". The banner reads "Change acknowledged" and the lozenge reads "Changed (acknowledged)".
6. **Edit again.** Edit the same section once more. After the check, the banner returns to "A pinned section changed".
7. **Re-pin.** Click "Re-pin to current version". The banner reads "Pinned sections are unchanged".
8. **Formatting only.** Make a word bold in a pinned section and publish. After 3 minutes and a reload, nothing is flagged.
9. **Rename a heading.** Rename a pinned heading. The row shows "Renamed" and the line "Section renamed to ...  (pinned as ...)". The banner stays green.
10. **Remove a section, then re-pin.** Delete a pinned section on the page. The row shows "Removed" and the banner turns red. Click "Re-pin to current version": an error says some sections no longer exist and lists them. Click "Change page or sections", choose again, pin.
11. **Change page.** Click "Change page or sections", then "Cancel". The pinned view returns unchanged.
12. **Remove pin.** Click "Remove pin". A warning asks to confirm. Click "Cancel", then "Remove pin" and "Remove". The pin form appears.
13. **Byline.** On the Confluence page, open the SpecPin byline item. It reads "n issues pinned, m flagged" and lists the issue with a link, summary and state. A flagged issue lists the changed sections. On a page with no pins it reads "No Jira issue is pinned to this page."
14. **Overview.** Open the SpecPin page from the Jira apps menu. A flagged issue is in the table. With none flagged it shows "No flagged issues".
15. **No page access.** Sign in as the second account. Open the pinned issue. The panel shows "Confluence page <id>", the warning "The page was not found, or you cannot view it, so section names are hidden.", rows named "Section 1", "Section 2", and the flag state. "Acknowledge", "Re-pin to current version" and "Check now" are absent. "Remove pin" is present only if this account can edit the issue.
16. **No edit permission.** As a user who cannot edit the issue, the panel shows no change buttons except "Check now".
17. **First use by a new user.** Forge shows an "Allow access" prompt. After allowing, the panel loads.
18. **Loading and error states.** With the browser set to offline, reload the panel: "SpecPin could not reach its backend. Try again." and a "Try again" button appear.

## What cannot be tested automatically

- UI Kit rendering. Agents and unit tests cannot see the screen; a person must check each surface.
- Event timing. Delivery can take up to 3 minutes and is not guaranteed in order.
- Behaviour on a site without Rovo.

## Before merging

- Unit tests and lint pass.
- For manifest or backend changes: deployed to development and checked through logs or the UI.
- For UI changes: a screenshot or a short description of what was clicked, in the pull request.
