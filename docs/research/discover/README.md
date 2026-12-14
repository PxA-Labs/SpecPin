# Discovery summary: which project to build for Codegeist 2026

Date: 2026-12-14. Deadline: Tuesday 22 December 2026, 12:00 pm Pacific (20:00 UTC).

## Recommendation

Build **I1 SpecPin** (working name) in **Apps for Software Teams**, with one read-only agent action as the bonus layer.

What it does: each Jira issue records the Confluence page version and sections it was built against. When the page changes, team-written code compares it section by section and flags only the issues pinned to a changed section, with before and after text. A byline on the page shows the author how many in-progress issues an edit affected.

Why this one, against the five judging criteria (20% each):

| Criterion | Why I1 fits | Honest weakness |
|---|---|---|
| Technological Implementation (first tie-breaker) | Deterministic differ written by the team, a 12-edit test suite committed before the code, and the app's own page-level mode as a visible baseline. Not an LLM wrapper. | Collapses to a plain notifier if formatting-only edits raise flags. |
| Design | Two small surfaces, one-click seeding for an empty judge site. | Two-step install across Jira and Confluence. Needs the before and after view to be memorable. |
| Potential Impact | A real, specific moment (spec edited mid-sprint). | Demand is low volume: one thread read directly, a 121-vote adjacent ticket, a 1-vote direct ticket. No first-hand user yet. |
| Innovation/Idea | Ordinary page, section level, routed to the affected assignee. | The baseline-and-flag pattern already exists for Jira-item requirements and Jira fields. |
| Presentation | "One edit, one of three issues turns amber." | None specific. |

AI-estimated total: 17 of 25. This is an estimate from simulated judges, not a prediction. No idea in this process scored above 3 of 5 on Impact.

Nothing here can promise a prize. 10,216 participants are registered and this year's entries are not visible yet.

## What past winners suggest

- 2025 first places were Secure Notes for Jira, Frank. and FleetOps. The winners post gives no judge reasoning, so everything beyond the list is inference.
- Inference from winners' own write-ups: one-sentence gaps inside the product, working on install with little setup, and in several cases no LLM in the core. One first-place team (Frank.) says it interviewed practitioners before building (carried from recon).
- Bonus prizes went mostly to apps that were already strong. A bonus layer is worth half a day, not more.
- Design and Presentation are new weight in 2026. A finished small product with a clear video should beat a larger unfinished one.

## The shortlist

| Rank | Idea | Category | Bonus | Verdict |
|---|---|---|---|---|
| 1 | I1 SpecPin | Software Teams | Atlassian MCP or Rovo agent | Feasible if two day-1 spikes pass |
| 2 | I4 Told Under: list the customers who were sent the old version of a knowledge-base article | Business Teams | Rovo agent or MCP | Best story, hardest install, nobody found asking for it. A 3-hour spike on day 1, then decide. |
| 3 | I6 Sample Sheet: reproducible sampling and checks for change tickets | Specialized Industries | Rovo agent or MCP | Buildable, unlikely to place without an audit practitioner. The only Jira-only fallback. |

Do not target the Marketplace bonus (a Jira plus Confluence app can be listed only as paid) or the Teamwork Graph bonus (Preview API, silent empty results, and a 2026 entry reports up to an hour before new items appear in the graph).

## Surprises from the final check

1. The 2025 rubric had three criteria; 2026 has five. Past winners under-represent polish and video quality.
2. Judging starts on 5 January 2027, the same day `rovo:mcp` apps must define `app.rovo` metadata or have deployments blocked. Add the metadata now.
3. `forge site provision` gives a demo site with Rovo and Jira Service Management. The free developer site has no Rovo. This removes the team's own testing problem, not the judges'.
4. The Confluence page API lists a `version` parameter, and the forum thread cited as evidence that old versions return empty bodies is about something else. The risk is smaller than the independent review said, but still untested.
5. A comment from October 2025 on the 121-vote ticket confirms that the existing workaround for finding issues linked to a page became unreliable. An earlier check could not see it.
6. Requirement Yogi has 1,033 installs and lets a Jira issue link to a specific requirement version. It is the rival to check by hand.
7. Two claims from earlier rounds were wrong and have been removed: that the accepted answer on the audit-evidence thread says "there is no single button", and that the engineering-change thread was unanswered.
8. Stale Copies (I9) was carried as the fallback if the cross-product spike failed. It has the same dependency, so it is not a fallback. I6 is.
9. A second submission must be "unique and substantially different", so the same code cannot be entered under two categories.

## Pilot outcomes

No pilot was run. Nothing was built, deployed or installed. The two spikes on day 1 are the first real test:

- Spike A: one app receives a Confluence page-updated event and writes to a Jira issue.
- Spike B: the body of an older page version can be fetched in a stable format.

## Decisions the team must make

1. Commit to I1 today, or spend 3 hours on I4's spike first? Default: I1, with the I4 spike in parallel only if a fourth person is free.
2. Who owns each of the three day-1 jobs: spike A, spike B, and the Requirement Yogi trial plus rules reading?
3. Which bonus on day 6: MCP or Rovo agent? Decide by which demo is more reliable on the demo site. Not both.
4. Will two or three people who have lived the problem be asked this week, and who asks them? This is the cheapest way to raise the Impact score.
5. Does quoting anyone from the university need the faculty mentor's permission?
6. What is the final name? "SpecPin" is unchecked for clashes.
7. If spike B fails, is storing section text acceptable, or does the team switch ideas?

The decision table for the evening of day 1 is at the end of `ideas-ranked.md`.

## Limits of this work

- Rubric scores are AI estimates from simulated judges. Real judges may weigh things differently.
- Novelty was checked only against what web searches and a handful of page reads could find. Marketplace listings were read, not installed. The 2026 gallery is not public. "No rival found" means only that.
- Problem evidence is public forum posts and vote counts. Nobody was interviewed.
- Forge capabilities are "documented", not "tried". Several documented features are in Preview.
- The citation check corrected 9 claims and left about 40 earlier references un-opened; those are listed in `citation-check.md` and kept out of the pitch text.
- No statement about what any standard or auditor requires has been verified.

## File index

| File | Contents |
|---|---|
| `README.md` | This summary. |
| `ideas-ranked.md` | Top 3 in full: pitch, hypothesis, prior work, ground truth, method, metrics, day-by-day plan, estimated scores, independent critique, risks and plan B, rules notes. |
| `ideas-all.md` | All ten ideas and the earlier drops, with the reason for each fate. |
| `human-checks.md` | Rules to read, questions for organisers and the community, facts to recheck, items needing a human decision, questions only the team can answer. |
| `citation-check.md` | Every source opened in the final check, what it confirmed, and the 9 corrections. |
| `independent-review.md` | The independent reviewer's full text on the top 3. |
| `gap-map.md` | The earlier map of gaps that the ideas were built from. |
| `recon/` | Five background files: past winners, bonus tracks, Marketplace landscape, Forge capabilities, unmet problems. |
