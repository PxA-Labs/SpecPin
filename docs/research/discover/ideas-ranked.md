# Ranked shortlist: top 3 ideas for Codegeist 2026

Date: 2026-12-14. Deadline: Tuesday 22 December 2026, 12:00 pm Pacific (20:00 UTC).

How to read this file:

- Every source was opened on 2026-12-14. The mark and tool follow each link. `[full]` and `[abstract]` are defined in `citation-check.md`; the tool is `curl`, `jira REST` (the public tracker API) or `WebSearch`.
- "Carried" means an earlier agent cited it and it was not re-opened in the final check.
- All rubric scores are AI estimates. They are not predictions of how judges will score.
- No pilot was run for any idea. Nothing was built or installed. Every "confirmed" means "documented", not "tried".
- The plan is day by day, as `_context.md` asks. Day 1 has time boxes because its results decide everything after it.

## Summary

| Rank | Idea | Category | Bonus to target | 8-day verdict |
|---|---|---|---|---|
| 1 | I1 SpecPin (working name) | Apps for Software Teams | Atlassian MCP or Rovo agent, one read action | Feasible if two day-1 spikes pass |
| 2 | I4 Told Under (working name) | Apps for Business Teams | Rovo agent or MCP read action | Risky; only as a pivot from I1's engine |
| 3 | I6 Sample Sheet (working name) | Apps for Specialized Industries | Rovo agent or MCP read action | Buildable, weak chance of placing; the only Jira-only fallback |

Recommendation: build I1. Keep I4 alive only until the evening of day 1. Keep I6 only as the fallback if one app cannot reach both Jira and Confluence.

## What past winners and this year's rubric say

Facts:

- 2025 first places: Secure Notes for Jira (Software Teams), Frank. (Business Teams), FleetOps (Specialized Industries). Sherlock Sync was 2nd in Software Teams and Compliant Workflows for Jira 3rd in Specialized Industries. The post gives no judge reasoning. https://www.atlassian.com/blog/developer/meet-the-winners-of-codegeist-2025-atlassian-williams-racing-edition [full, curl]
- 2024: Compass Whiteboard took first place in its category and a Runs on Atlassian bonus. https://www.atlassian.com/blog/developer/codegeist-2024-winners [full, curl]
- A submission can win one grand prize and one bonus prize. The video should be under five minutes. The app must install on a judge's test environment from an installation link. Judging runs 5 January to 3 February 2027. https://codegeist2026.devpost.com/rules [full, curl]
- The 2026 rubric has five criteria at 20% each; ties break in rubric order, so Technological Implementation is first. `docs/hackathon/judging-rubric.md`
- 10,216 participants are registered and the gallery is not public yet. https://codegeist2026.devpost.com/project-gallery [full, curl]

Inferences (mine and the recon's, from winners' own write-ups; no judge has said this):

- Winners can be stated in one sentence as a gap inside the product. Secure Notes, File Field Cloud and Compass Whiteboard fit that shape (carried from `recon/past-winners.md`).
- Several 2025 podium apps had no LLM in the core (recon counts 4 of 9; carried).
- Most Rovo bonus winners in 2024 and 2025 were also podium apps (carried). A bonus layer does not rescue a weak core.
- Frank.'s team says it interviewed HR professionals before building (carried). None of the three ideas below has first-hand user contact yet.
- The 2025 rubric had three criteria. Design and Presentation are new weight in 2026, so 40% of the score is now product completeness and the video.

What this means for the choice: the idea must (1) work on an empty site with one click of seeding, (2) have one screen a judge remembers, (3) say its gap in one sentence, and (4) not depend on an LLM or on a Preview API for the core.

---

## Rank 1. I1 SpecPin: pin each Jira issue to the Confluence spec version and sections it was built against

Working name only. Avoid "Drift", "Guard" and "Watch": Requirement Drift Guard, Spec Watch, Doc Drift and SpecGuard already use them.

### Pitch

User: a developer or tester whose acceptance criteria live on a linked Confluence page.

Moment: the product owner edits that page mid-sprint and the assignee finds out at review or QA.

SpecPin records, for each issue, the page version and the sections the issue relies on. When the page changes, deterministic code written by the team compares the page section by section and flags only the issues pinned to a changed section. The issue shows the before and after text with two buttons: Acknowledge and Re-pin. On the Confluence page, a byline item tells the author "3 issues in progress against v7; 2 affected by your last edit".

One-sentence gap: "Jira does not know which version of the spec an issue was built against, so a spec edit reaches either everyone or no one."

### Hypothesis (what a judge can watch succeed or fail)

A suite of 12 page edits is written and committed before the differ is coded. The seeded page has 3 sections plus one requirements table; 3 issues are pinned to different sections.

- On every edit, the set of flagged issues equals the expected set.
- Formatting-only, whitespace-only and reorder edits flag nothing.
- The app's own page-level mode (the "watch the page" baseline) flags all 3 issues on every edit.

Expected misses, shown and not hidden: heading rename, section move, table-cell edit, revert to the pinned text, storage-format change with no visible change.

Kill line: fewer than 10 of 12 correct, or any false flag on a formatting-only edit. Below that line the app is a page notifier, which is not new.

### Theory of change

If routing is precise, teams can keep criteria on the page instead of copying them into issues, and assignees can stop watching whole pages. This part is not tested by the suite. The day-7 outsider task (below) is the only check on it.

If the differ fails on renames and moves, the finding is that section identity in Confluence needs an explicit anchor.

### Closest prior work, verified, and how this differs

| Existing thing | What it does (from the listing or docs) | Difference |
|---|---|---|
| Requirement Yogi, 1,033 installs | Requirements defined in Confluence; "link a specific version to your Jira issue". Suspect flags are set on requirements; linking Jira issues does not trigger suspects. https://marketplace.atlassian.com/apps/1214094/requirement-yogi-requirements-management-for-jira [full, curl]; https://docs.requirementyogi.com/cloud/suspects [full, curl] | Works on its own requirement objects. Whether it flags a linked Jira issue when the requirement changes is unverified. This is the rival that matters most. |
| Tracestitch | "When a requirement's text changes, every linked work item is flagged until someone reviews the change." Requirements are Jira work items. https://marketplace.atlassian.com/apps/1050890225/tracestitch-requirements-and-traceability-for-jira [full, curl] | Same pattern, but the requirement text lives in Jira, not on a Confluence page. |
| Requirement Drift Guard, 1 install, free | Baseline at first move to In Progress, before/after diff, acknowledge. Watches Summary, Description, Priority. Listing does not mention Confluence. https://marketplace.atlassian.com/apps/1056029412/requirement-drift-guard-field-change-tracking-for-jira [full, curl] | Same pattern on Jira fields only. |
| Spec Watch; Linked Docs Review | A Jira change flags the linked Confluence page; Linked Docs Review lists stale lines and keeps the page version with each review. https://marketplace.atlassian.com/apps/1632122965/spec-watch-for-jira-and-confluence [full, curl]; https://marketplace.atlassian.com/apps/2245805503/linked-docs-review [full, curl] | Opposite direction. A judge may still see "the mirror image of an existing app". |
| HistoryPro, 1 install | Links page versions to Jira tickets; baseline from issue status. https://marketplace.atlassian.com/apps/587003798/historypro [full, curl] | Lives on the page history; listing mentions no flag on the issue. |
| Confluence automation | A "Page edited" trigger exists, so a page-level notice to a linked issue can be built without an app. https://support.atlassian.com/cloud-automation/docs/triggers-in-confluence-automation [full, curl] | Page level only. This is the honest baseline. |
| Rovo "Summarize changes" | Summarises changes "since your last visit" to a page. https://support.atlassian.com/confluence-cloud/docs/summarize-changes-with-atlassian-intelligence/ [full, curl] | Per reader, not per issue. |
| SpecGuard MCP (self-described Codegeist 2026 entry) | Scores a local code diff against Jira acceptance criteria and linked Confluence constraints. https://github.com/maomuxz/specguard-mcp [full for README, curl] | Compares code with the spec as it reads today. The README does not mention pinned page versions. Same words though: spec, drift, Jira, Confluence. |

What is left as new: an ordinary Confluence page (no requirement objects), section-level comparison, and routing to the assignee of the affected issue only. Do not claim "first baseline" or "first drift detector". Word every comparison as "the listing does not mention", never "cannot": no rival app was installed.

### Ground truth

Problem evidence:

- One Community question (2024-02-29): requirements in Jira link to Confluence pages, and the asker wants the person working on the issue to be notified when the linked page changes. The only reply points to Confluence page notifications. https://community.atlassian.com/t5/Jira-questions/Jira-notification-if-confluence-page-was-changed/qaq-p/2625237 [full, curl]. Recon reports three more threads from 2019 to 2024; they were not re-opened.
- JRACLOUD-81075, listing the issues linked to a Confluence page through JQL: 121 votes, Gathering Interest. A comment of 2025-10-16 says the workaround function "started returning inconsistent results". This is adjacent demand, not a request for this feature. https://jira.atlassian.com/browse/JRACLOUD-81075 [full, jira REST]
- The direct ticket is weak: JRASERVER-71219, 1 vote, closed for low engagement. https://jira.atlassian.com/browse/JRASERVER-71219 [full, jira REST]

State the demand as recurring but low volume. A judge who searches will find the 1-vote ticket.

Buildability:

- `avi:confluence:updated:page` exists; the payload has the page with its version; scope `read:confluence-content.summary`. https://developer.atlassian.com/platform/forge/events-reference/confluence/ [full, curl]
- Get page by id accepts `version` and `body-format` query parameters. https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/ [full, curl]. Whether an old version returns its body is not stated: spike B.
- One app can cover Jira and Confluence, one required and one optional, with a shared installation ID. https://developer.atlassian.com/platform/forge/app-compatibility/ [full, curl]. The page does not say whether events from the optional product are delivered: spike A.
- Remote links of an issue: `GET /rest/api/3/issue/{issueIdOrKey}/remotelink`, scope `read:jira-work`. https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-remote-links/ [full, curl]
- Byline item with a dynamic title: https://developer.atlassian.com/platform/forge/manifest-reference/modules/confluence-content-byline-item/ [full, curl]. Issue context panel with a status lozenge: https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-issue-context/ [full, curl]
- Storage value cap 240 KiB: https://developer.atlassian.com/platform/forge/limits-kvs-ce/ [full, curl]
- Trigger events "may take up to 3 minutes". Self-generated events carry a `selfGenerated` flag and are filtered only if the app sets `ignoreSelf`. https://developer.atlassian.com/platform/forge/manifest-reference/modules/trigger/ [full, curl]

### Baseline

Today the assignee watches the page and reads the page history by hand, or the team pastes criteria into the issue. A page-level automation rule is possible without an app. In the demo the baseline is the app's own page-level mode, shown next to the section mode on the same 12 edits.

### Method

Forge, JavaScript, UI Kit. No LLM in the core.

1. Pin. One click in the issue panel pins the linked page at its current version; the user may tick sections, default is the whole page. Auto-pin on the first move to In Progress when the issue has exactly one Confluence remote link (only this link type is supported; say so). Stored: issue key, page id, version, and for each section a key and a hash of the normalised text.
2. Sectioniser. Split at headings, key by heading path, normalise (formatting marks, whitespace, macro ids), hash. Pure functions with unit tests.
3. On page update. Fetch the new version, sectionise, match by heading path first and by content hash second. The same hash under a new heading is a rename or move, not a change. Pages with no headings fall back to whole-page mode and are labelled as such.
4. Flag. Issue property, panel lozenge, one comment. Never use the issue's Updated time as a signal (JRACLOUD-98238: editing a linked page can change it; https://jira.atlassian.com/browse/JRACLOUD-98238 [full, jira REST]).
5. Before and after view for each changed section. Acknowledge or Re-pin.
6. Byline item on the page, fed from the app's own pin index.
7. First-run buttons: "Create sample spec and 3 issues" and "Run sample scenario". Scenario edits are made from a resolver as the user so the event fires normally.

Trade-offs chosen:

- Hashes, not page bodies, are stored. If spike B shows old bodies cannot be fetched, store the normalised text of pinned sections instead and say so in the privacy notes.
- Heading-path matching is simple and explainable, and it fails on renames. Content-hash matching covers renames. Neither covers a section that is both renamed and edited; that case is reported as "section removed, new section added".
- Manual pinning costs first-run value. Auto-pin from one link type covers the common case without building three link lookups.

### Metrics (shown in the video and repeatable by a judge)

- Edits where the flagged set equals the expected set, out of 12, with each miss named.
- False flags on non-semantic edits (target 0).
- The same two numbers for page-level mode.
- Clicks from flag to changed text (target 1).
- Byline count matches panel state after each edit.
- Minutes and clicks from install to first flag on an empty site, measured by someone outside the team.

### Pilot result

None. No pilot was run. The two spikes on day 1 are the pilot.

### Plan (8 days, 14 to 21 December; submit on the evening of day 8)

Day 1, Monday 14 December:

- Hours 0 to 2: Forge CLI, `forge create`, a hello-world issue panel deployed. Run `forge site provision` for a demo site with Rovo (https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/ [full, curl]). One person reads the rules page end to end.
- Hours 2 to 5, spike A: one app with Jira required and Confluence optional. Receive `avi:confluence:updated:page` and write an issue property in the same handler. If it fails, swap required and optional and retry once.
- Hours 2 to 5, spike B (second person): fetch version N-1 of a page with `body-format=storage`, then with `atlas_doc_format`. Save both. Pick one format for the whole project.
- Hours 5 to 7: write and commit the 12-edit suite as a table of edit, expected flagged issues, expected reason. Include one table section.
- Hours 5 to 7 (third person): start the Requirement Yogi Cloud trial and check whether a linked Jira issue is flagged when a requirement changes. Write down what happened.
- Evening decision: go, pivot or fall back. See Plan B.

Day 2: sectioniser and normaliser with unit tests (one person); pin store and one-click pin (second); seeding button (third).

Day 3: trigger to diff to flag, end to end, on the seeded page. Run the suite for the first time.

Day 4: before and after view; Acknowledge and Re-pin; byline item.

Day 5: scenario runner; auto-pin from one remote link; empty and error states. Feature freeze at the end of the day.

Day 6: production deploy; install on a second clean site using only the written guide; run the suite; fix. Then one bonus layer: a single read action `preflight(issueKey)` exposed to one `rovo:agent` and through `rovo:mcp`, with `app.rovo` metadata.

Day 7: outsider test (install to first flag, timed). Outsider task on a page of their own, not the seeded one: record what gets flagged. Collect numbers. Write the install guide and the baseline table.

Day 8: video (problem 30 seconds, seeded demo about 3 minutes, limits and numbers 45 seconds); Devpost text; submit with several hours to spare. Tuesday morning Pacific is buffer only.

Cut order if time runs short: external MCP client demo, then auto-pin, then the rich side-by-side diff (keep a plain before and after text view). Never cut seeding or the byline.

### AI-estimated rubric scores (estimates, not predictions)

Scale 1 to 5. Combined from three simulated judge panels, the independent review, and the citation check.

| Criterion | Estimate | Main reason |
|---|---|---|
| Technological Implementation | 4 | Team-written differ, committed suite, in-app baseline. Drops to 2 if spike B fails or formatting edits raise flags. |
| Design | 3 | Two small surfaces plus seeding. Needs the before and after view as the memorable screen. Two-step install hurts. |
| Potential Impact | 3 | Real but low-volume demand; no first-hand user yet. |
| Innovation/Idea | 3 | Narrow wedge; the baseline-and-flag pattern exists elsewhere. |
| Presentation | 4 | "One edit, one of three issues turns amber" is easy to film. |

Total 17 of 25. The two 3s that can still move are Impact (two or three real conversations) and Innovation (the Requirement Yogi check).

### Independent critique and disagreements

The independent reviewer ranked I1 first and scored it impact 3, execution 4, presentation 4. Points where the reviews differ, and how this file resolves them:

| Topic | Panel and critics | Independent review | Resolution |
|---|---|---|---|
| Side-by-side diff | Feasibility critic: cut the Custom UI diff first. | Keep the visual section diff as the hero screen. | Keep a before and after view in UI Kit as must-have. Only the richer Custom UI rendering is cuttable. |
| Auto-pin | One panel: promote to core. Feasibility critic: cut early. | Name the link type it reads. | Core, but for one link type only (a single Confluence remote link), built on day 5, second in the cut order. |
| Old page bodies (spike B) | Unverified. | Cites dated reports that old versions return empty bodies. | The thread cited is about a missing `body-format` parameter and was solved (see `citation-check.md`, C7). The docs list a `version` parameter. Still untested, so the spike stays first on day 1. |
| Novelty | Novelty critic: pass, score 3. | Narrower than claimed; Linked Docs Review and the automation route were missing from the baseline. | Both added to the table above. |
| Suite validity | Counted as a strength. | The suite is written by the differ's authors on a 3-section page. | Added one table section to the suite and an outsider task on a non-seeded page on day 7. |
| Theory of change | Accepted. | Not tested by the plan. | Agreed. Stated as untested above. |

### Risks and plan B

| Risk | Sign | Response |
|---|---|---|
| Spike A fails: one app cannot receive Confluence events and write to Jira | No event after swapping required and optional | Try a scheduled trigger that polls page versions for pinned pages. If the app cannot call Confluence at all, I1 and I4 are both dead; switch to I6 on the evening of day 1. |
| Spike B fails: old version bodies not retrievable | Empty or missing body for `version=N-1` | Store normalised section text at pin time. Costs a clear privacy note. |
| Formatting edits change the stored format | False flags in the suite on day 3 | Tighten the normaliser for one more half day; if still failing, ship whole-page mode honestly and expect a low Implementation score. |
| Requirement Yogi already flags linked issues | Day-1 trial shows it | Keep going; restate the difference as "no requirement objects, any page" and expect Innovation 2. |
| A 2026 entry does the same thing | Gallery opens or a search finds one | Cannot be ruled out. One search on 2026-12-14 found none (WebSearch, weak evidence). |
| Events take minutes | Seen on day 3 | Claim precision, not speed. Add a "Check now" button that runs the comparison on demand for the video. |
| Judge's site has no Rovo, or MCP exposure is off | Unknown | The core must work with no agent. The bonus layer is labelled optional in the video. |
| Days 4 to 6 overloaded | Slipping on day 4 | Follow the cut order. Freeze on day 5 regardless. |

### Rules and data-handling notes

- Store ids, version numbers and hashes. Request the narrowest scopes. Filter any list of issues by what the viewer may see.
- Seed fictional company, people and spec text. No real course, employer or customer content.
- Search the Marketplace and Devpost for the final name before recording.
- If a section's text is returned to an agent, put it in a clearly delimited field and state in the action description that it is quoted document content, not instructions.
- State in the write-up that `rovo:mcp` is Preview and that external exposure is off by default (https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/ [full, curl]).
- A Jira plus Confluence app can be listed on the Marketplace only as paid (app-compatibility page above), so do not target the Marketplace bonus.

---

## Rank 2. I4 Told Under: when a knowledge-base article changes, list the customers who were sent the old version

### Pitch

User: a support team lead on a Jira Service Management desk.

Moment: an article is corrected (a refund window, a wrong procedure) and the lead needs to know which customers were already sent the old text.

When an agent shares an article link in a public comment, the app treats that as a pin to the page version live at that time. When the relevant section later changes, the app lists the open and recently resolved requests that were sent the older version, with old and new wording and a one-click internal note. Agents do nothing extra. Nothing is sent to customers automatically.

One-sentence gap, worded carefully: "We found no built-in view or listed app that shows which requests were sent an earlier version of an article (searches on 2026-12-14, not exhaustive)."

### Hypothesis

On a seeded desk with 8 requests linking one article (5 before an edit to section A, 3 after) and 4 requests linking other pages, the correction list contains exactly the 5 and none of the other 7.

The claim that matters more and can fail: agents link articles often enough for the list to be useful. If they paste text or use canned responses, coverage is near zero.

### Theory of change

An article correction stops being a silent event and becomes a short follow-up list. The risk is behavioural, not technical.

### Closest prior work, verified, and how this differs

- JSDCLOUD-13797: customers cannot subscribe to article updates. 8 votes. This is forward notification, a different job. https://jira.atlassian.com/browse/JSDCLOUD-13797 [full, jira REST]
- Spec Watch and Linked Docs Review flag the page when Jira changes (links above). Opposite direction.
- Read-confirmation apps track internal readers of a page version, not customers who were sent a link (carried, not re-opened).
- No app or 2026 entry doing this was found. Searches were about two per idea, and web search covers the Marketplace poorly. Absence of rivals together with absence of requests may mean low demand.

### Ground truth

- Mechanism: "Share as comment ... will add a link to the respective article in the comment field"; a knowledge-base space must be linked to the service space. https://support.atlassian.com/jira-service-management-cloud/docs/share-knowledge-base-articles-with-customers-in-a-request/ [full, curl]
- No user was found asking for this list. The need is inferred.
- `avi:jira:commented:issue` is sent when a comment is created or edited. Restricted comments need an extra scope and then carry `comment.visibility`. No JSM public or internal flag is described. https://developer.atlassian.com/platform/forge/events-reference/jira/ [full, curl]
- JSM has no comment event of its own. https://developer.atlassian.com/platform/forge/events-reference/jira-service-management/ [full, curl]
- Unverified: public versus internal flag for JSM comments; turning a portal article link into a page id; linking a knowledge-base space to a service project from an app; whether articles on a judge's site are ordinary pages.

### Baseline

Today the lead searches comments by hand, or does nothing until the old instruction fails for a customer.

### Method

Forge, JavaScript, no LLM. (1) On comment created: parse links and smart-link cards to same-site Confluence pages; fetch the public or internal flag from the service desk comment API if the event lacks it. Store issue key, comment id, page id, version, section hashes; never comment text or customer identifiers. (2) On page update: I1's section comparison between each pinned version and the new one. (3) Correction list as a project page, grouped by article, filtered by the viewer's permissions. (4) Backfill is cut to "since install" unless version timestamps prove easy. (5) Seed button: article, 12 requests, comments, fictional customers.

Stated limits: pasted text is invisible; a link without a section anchor falls back to "the page changed" and over-flags.

### Metrics

Precision and recall on the seeded set (5 of 5, 0 false). Agent actions needed to create a pin (0). Pass or fail on: internal versus public comment, link to an unchanged section, article edited twice, link removed, page deleted. Share of "told" events that are invisible by design, stated.

### Pilot result

None.

### Plan

Day 1, in parallel with I1's spikes and limited to 3 hours: on the demo site, create a service request, share an article as a public comment, add an internal comment, and read both from a Forge trigger. Go only if the body, the link and the public or internal flag are all readable and the desk plus knowledge base can be set up in under five minutes. Otherwise drop I4 that evening.

If it passes and the team prefers it: day 2 link extraction with unit tests over 15 sample comments, pin store. Day 3 section comparison; three conversations with people who work a support queue about link versus paste; go or no-go. Day 4 page handler and correction list. Day 5 seeding, empty states, freeze. Day 6 clean-site test. Day 7 bonus action and numbers. Day 8 video and write-up.

### AI-estimated rubric scores (estimates)

| Criterion | Estimate | Main reason |
|---|---|---|
| Technological Implementation | 2 to 3 | Three unverified platform assumptions; heavy seeding; without anchors it is a join of two tables. |
| Design | 3 | One list view with a clear job. Setup on an empty site is the weak point. |
| Potential Impact | 3 | Specific moment, no evidence that anyone asked. |
| Innovation/Idea | 4 | Pin taken from evidence already in the ticket; nothing similar found. |
| Presentation | 4 | The sentence is easy to repeat. |

Total 16 to 17 of 25, with wider variance than I1.

### Independent critique and disagreements

- The independent reviewer scored execution 2 (panels: 3, 5 of 10, and 2). They agree in substance: the install path is the worst of the three.
- The reviewer adds two points the panels did not make: the seeded test is close to circular, because the seeder writes the links the parser reads; and three campus helpdesk conversations cannot settle whether commercial support agents link or paste. Both are accepted here.
- Disagreement worth keeping: on story alone I4 beats I1, and Innovation plus Presentation are 40% of the score. I1 is still ranked first because an app that a judge cannot get running scores near zero on the first two criteria.

### Risks and plan B

- Low coverage where desks paste text: no technical fix. Ask before building.
- An unconfirmed visibility flag could show internal notes as "sent to customer": the day-1 spike decides.
- Plan B is I1. The engine is shared, so the cost of trying I4 is the 3-hour spike.

### Rules and data-handling notes

The app reads customer conversations. Store ids and hashes only. Make any backfill an explicit admin action with a stated window. Demo on a seeded desk with fictional customers and a fictional policy. In conversations with support staff, ask about practice only: no tickets, no screenshots, roles only, with permission.

---

## Rank 3. I6 Sample Sheet: reproducible sampling and rule checks for change tickets, written to a Confluence page

### Pitch

User: an IT compliance or internal audit analyst.

Moment: fieldwork week, when a reviewer asks for the full history of 20 changes and the analyst spends days on screenshots and exports.

The app draws a seeded, reproducible sample from a JQL population, runs fixed checks on each ticket's changelog, and writes a page with the population hash, seed, algorithm, a result per ticket (pass, exception, cannot determine) and the changelog rows behind each result.

Fixed line on every output: "Reproducible sample and rule results for a reviewer to inspect; not an audit opinion and not evidence of compliance with any standard."

### Hypothesis

On a fresh site seeded with 40 synthetic change tickets and planted exceptions: the same seed returns the same sample on every run; the checks find every planted exception and no false ones; each result points to a row visible in native issue history.

The independent reviewer's objection stands: the first claim is true of any seeded generator and the second is circular because the team plants what the checks look for. The only informative number is the "cannot determine" rate on a messy, hand-made project.

### Theory of change

Days of screenshot collection become a re-runnable page. It changes practice only if reviewers accept it, which the team cannot check in 8 days.

### Closest prior work, verified, and how this differs

- Issue History Export: field-change rows by space, filter or JQL and date range; no sampling mentioned. https://marketplace.atlassian.com/apps/489420263/issue-history-export-excel-csv-for-jira [full, curl]
- Auditforge, 1 install: AI narrative from tickets the user selects. https://marketplace.atlassian.com/apps/2127001506/auditforge [full, curl]
- Change Decision Evidence for JSM: compares change details with values at the last final approval, so one of the four planned checks already exists. https://marketplace.atlassian.com/apps/3043476428/change-decision-evidence-for-jira-service-management [full, curl]
- Change History Export for Jira, a Codegeist 2026 entry: a Rovo agent answering "who changed what, and when" from change history; no sampling mentioned. https://devpost.com/software/change-history-export-for-jira [full, curl]
- Native: an Automation rule with a random function, suggested in a 2020 thread. https://community.atlassian.com/t5/Jira-Service-Management/Can-Jira-select-a-random-sample-of-issues-for-QA/qaq-p/1419911 [full for question and accepted answer, curl]
- 2025: Immutable Ledger for Jira (bonus) and Compliant Workflows for Jira (3rd place) show the audit theme has been rewarded and is no longer fresh (winners post above).
- Not checked: governance platforms outside Atlassian that may sample Jira tickets.

What is left as new: the combination of a seeded sample, pass or fail checks with supporting rows, and a re-runnable page. The sampler itself is an afternoon of work.

### Ground truth

- Question of 2026-07-28: auditors ask for "the full history for these 20 changes"; the team ends up "manually collecting screenshots and CSV exports"; "It takes days and feels error-prone". 16 answers; the accepted answer recommends a vendor's Time in Status report. https://community.atlassian.com/forums/Jira-questions/How-do-you-prepare-change-management-evidence-from-Jira-for/qaq-p/3268057 [full for the question, curl]. One thread is one organisation, and the replies show a served market.
- JRACLOUD-87149, 75 votes, In Progress; JRACLOUD-92893, 184 votes, In Progress. https://jira.atlassian.com/browse/JRACLOUD-87149 and https://jira.atlassian.com/browse/JRACLOUD-92893 [full, jira REST]. Part of the gap may close natively.
- `avi:jira:updated:issue` carries a changelog (Jira events page above). The changelog REST endpoint and its scopes are unverified.
- Nothing about what any standard or auditor requires has been verified. Refer to standards only as the context the thread's author named.

### Baseline

Screenshots plus CSV exports; or one of the export apps above.

### Method

Forge, JavaScript, Jira only for the core, no LLM. Frozen population (JQL plus period, list of ids, hashed). Seeded sample; the page prints hash, seed and algorithm; no claim about sample size. Checks as pure functions: approval (a mapped status transition) before the first implementing transition; no mapped field changed after approval; evidence link present at closure. "Approver differs from implementer" reports "cannot determine on a single-user site" and is not faked. One setup screen maps statuses and fields. Queue-based seeder with a progress indicator, since about 160 writes exceed one function run.

### Metrics

Planted-exception recall and false exceptions. Same seed, same sample; different seed, different sample. Share of "cannot determine" on the seed and on a messy hand-made project. Install to first page, timed. Each exception in the demo checked on camera against native history.

### Pilot result

None.

### Plan

Day 1 spikes: read a changelog from Forge; create and transition issues as the app and as the user and inspect the authors. Day 2 check functions with unit tests on recorded fixtures. Day 3 queued seeder and sampler. Day 4 setup screen and results view. Day 5 page writer; freeze. Day 6 clean-site test; one conversation with someone who has sat through an audit. Day 7 bonus action, video. Day 8 buffer and submission.

### AI-estimated rubric scores (estimates)

| Criterion | Estimate | Main reason |
|---|---|---|
| Technological Implementation | 3 | Works on an empty site, but the logic is simple and the seeded history is all created on install day by the app. |
| Design | 3 | Coherent flow; dry output. |
| Potential Impact | 2 to 3 | Best first-hand pain of the three, but a served market and no practitioner. |
| Innovation/Idea | 2 | Export tools abound; one check already ships elsewhere; audit theme rewarded in 2025. |
| Presentation | 2 | A table of pass and exception rows is hard to make watchable. |

Total 12 to 13 of 25.

### Independent critique and disagreements

- Impact: panels gave 4 of 5, 6 of 10 and 3 of 5; the independent reviewer gave 2 of 5, arguing that auditors usually draw their own sample, so a tool for the auditee solves the wrong side. Nobody in this process can confirm or refute that. It needs a practitioner.
- Execution: the independent reviewer gave 4 (least likely to fail on a judge's site); panels gave 3 (seeding load and undemonstrable checks). Both are right about different things.
- The tournament ranked I6 third and this file keeps that order. The reason it stays in the top 3 is practical: it is the only shortlisted idea that needs Jira alone.

### Risks and plan B

- The demo looks like one scripted path: let the judge change the seed and plant an exception of their own.
- Audit vocabulary invites compliance claims: the disclaimer appears on screen and in the Devpost text.
- No shared code with I1 or I4: a failed day-1 spike leaves nothing to reuse.
- Without a practitioner voice, the entry lacks the insider knowledge that Specialized Industries appears to reward.

### Rules and data-handling notes

Synthetic tickets only. No statement about statistical sufficiency. No named standard except as the thread's stated context. Do not name or characterise the thread's poster.

---

## Decision rule for the evening of day 1

| Spike A (cross-product) | Spike B (old bodies) | I4 spike | Do |
|---|---|---|---|
| Pass | Pass | Fail or not run | Build I1. |
| Pass | Pass | Pass, and the team has a support contact | Team choice between I1 and I4. Default I1. |
| Pass | Fail | Any | Build I1 with stored section text. |
| Fail, polling works | Any | Any | Build I1 with a scheduled comparison and a "Check now" button. |
| Fail, no Confluence access at all | Any | Any | Build I6. |

## Citations

All accessed 2026-12-14. Full list with what each source was checked for: `citation-check.md`.
