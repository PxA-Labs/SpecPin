# Demo outline

An outline of facts to show in a video of 3 to 5 minutes. It is not a script. The team writes its own narration and submission text.

State of the features: the sample steps and the agent were run once on the team's development site on 16 December 2026 (one issue, one account) ([`contracts/stage-4.md`](contracts/stage-4.md)). Do not show a fact in the video that you have not seen work.

Criteria are from [`hackathon/judging-rubric.md`](hackathon/judging-rubric.md).

## Before recording

- A site with Rovo.
- The app installed in both Jira and Confluence.
- A fresh issue with no pin.
- The sample page not yet created.
- A terminal ready to run `SPECPIN_STRICT=1 npm test` in `specpin/`.

## Shots

| Shot | On screen | Fact it shows | Criterion | Length |
|---|---|---|---|---|
| 1 | A site with no prepared content, an empty issue, the empty SpecPin panel | The panel's two sentences. Nothing is set up beforehand | Design | 20 s |
| 2 | Click "Try it with a sample page". The pinned view with two sections | The sample page is created on the site and the issue is pinned. Both sections read "Unchanged" | Technological implementation | 20 s |
| 3 | Click "Make a formatting-only edit". Page history shows a new version | New version, both sections "Unchanged", no flag | Technological implementation, Innovation | 25 s |
| 4 | Click "Edit a section that is not pinned" | An edit elsewhere on the page flags nothing | Innovation | 15 s |
| 5 | Click "Change a requirement" | New version, Refunds "Changed", Delivery "Unchanged", issue flagged | Technological implementation, Innovation | 25 s |
| 6 | Edit a sentence in Confluence by hand, then "Check now" | The result is not canned: the real page is compared | Technological implementation | 30 s |
| 7 | Acknowledge, then Re-pin | The two ways to resolve a flag, and the banner colours: green, red, blue | Design | 30 s |
| 8 | The byline on the page, then the overview page | The page author sees who relies on the page. The overview lists flagged issues | Design | 20 s |
| 9 | Trash the sample page, reload the issue | A yellow warning, not green, when the page cannot be read | Design, Presentation | 20 s |
| 10 | Rovo chat: the SpecPin agent on the flagged issue | The agent reports the result from its action. The comparison is code, not the agent | Innovation, Presentation | 30 s |
| 11 | Terminal: `SPECPIN_STRICT=1 npm test` | Acceptance scorecard: 12 of 12 cases | Technological implementation | 15 s |
| 12 | The acceptance numbers ([`testing.md`](testing.md)) | Watching the whole page would flag 37 times where 7 are expected | Potential impact | 15 s |
| 13 | `manifest.yml` | One app across Jira and Confluence, no external service, no web trigger | Technological implementation | 15 s |
| 14 | The known limits (judge guide, section 7) | The limits, stated | Presentation | 15 s |

The shots add up to about 5 minutes. Cut shots 5, 8 or 13 first.

## Facts by criterion

| Criterion | Facts to show |
|---|---|
| Technological implementation | Sample page created on a site with no prepared content. Formatting-only edit: new version, no flag. Requirement change: one of two sections flagged. Hand edit and Check now. 12 of 12 acceptance cases. One app across two products with no external service |
| Design | The empty panel's two sentences. Green, red, blue and yellow states. Acknowledge and Re-pin. The byline. The overview |
| Potential impact | The problem on screen: a page edit reaches everyone watching it, or no one. 37 flags for "watch the page" against 7 expected in the acceptance suite |
| Innovation | Section-level pins. A deterministic comparison in code, with the agent reporting the result and not deciding it |
| Presentation | The whole loop in one take: pin, edit, flag, resolve. The agent answering from its action. The limits, stated |
