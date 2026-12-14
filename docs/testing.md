# Testing

## Strategy

| Level | What it covers | How it runs | State |
|---|---|---|---|
| Unit tests | Section splitter, normaliser, comparison and matching | `npm test` in `specpin/`, no Forge needed | Not written yet |
| Acceptance suite | A fixed set of page edits with the expected flagged issues | Unit-level, driven from fixture pages | Not written yet |
| Integration checks | Event delivery, REST calls, storage, on a real site | `forge deploy`, then `forge logs` | Two day-1 checks passed |
| Manual click-through | Issue panel, byline item, first-run flow | A person on the development site | Not started |
| Clean-install test | Install from the written guide on a second empty site | A person who did not write the code | Not started |

## The acceptance suite

The suite is the app's central claim made checkable. It is written and committed **before** the comparison code, so the expected results cannot be adjusted to fit the implementation.

**Fixture:** one page with three headed sections and one requirements table; three issues, each pinned to a different section.

**Each case records:** the edit made, the issues expected to be flagged, and the reason.

The full suite will have 12 cases. The kinds of edit planned so far, to be written out with fixtures:

| Kind of edit | Expected |
|---|---|
| Change a sentence in one section | Only the issue pinned to that section is flagged |
| Formatting only (bold, italics) | Nothing flagged |
| Whitespace only | Nothing flagged |
| Reorder sections without changing text | Nothing flagged |
| Rename a heading | Reported as renamed, not as changed |
| Move a section under another heading | Reported as moved |
| Edit a table cell | To be decided; record the actual result |
| Revert to the pinned text | Flag clears |
| Add a new section | Nothing flagged |
| Delete a pinned section | The issue pinned to it is flagged as removed |

**Baseline for comparison:** a page-level mode that flags every pinned issue on every edit. This is what "watch the page" gives today.

**Pass line:** at least 10 of 12 cases correct, and no flag on any formatting-only edit. Below that line the app is no better than a page notifier.

**Report misses.** Cases the app gets wrong are listed in the README and shown in the demo, not hidden.

## What cannot be tested automatically

- UI Kit rendering. Agents and unit tests cannot see the screen; a person must check each surface.
- Event timing. Delivery can take up to 3 minutes and is not guaranteed in order.
- Behaviour on a site without Rovo.

## Before merging

- Unit tests and lint pass.
- For manifest or backend changes: deployed to development and checked through logs or the UI.
- For UI changes: a screenshot or a short description of what was clicked, in the pull request.
