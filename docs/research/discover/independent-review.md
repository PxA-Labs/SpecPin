# Independent review: I1 SpecPin, I4 Told Under, I6 Sample Sheet

Reviewer stance: independent, did not read the recon or gap-map files. All web sources accessed 2026-12-14. Each is marked [full] (page body read through a fetch tool's summary), [abstract] (search snippet only) or [title only] (fetch returned the title and nothing else). Nothing here was tested on a live Atlassian site.

## Verdict

1. **I1 SpecPin**: build this. Best fit to the theme, only needs Jira and Confluence on a judge's site, strongest test design. Novelty is narrower than the proposal admits.
2. **I4 Told Under**: best story and the most original idea, but the worst install path and zero direct demand evidence. Keep it as a day-1 option only if its kill spike passes within hours; otherwise it is I1's second act, not a separate project.
3. **I6 Sample Sheet**: most buildable, least likely to place. The "reproducible sample" headline is a seeded shuffle; the market is crowded with exporters; the team has no practitioner.

| | Impact | Execution | Presentation |
|---|---|---|---|
| I1 SpecPin | 3 | 4 | 4 |
| I4 Told Under | 3 | 2 | 4 |
| I6 Sample Sheet | 2 | 4 | 2 |

Scores are 1-5 against the Codegeist rubric (five criteria at 20% each). None gets a 5 on impact: no proposal has evidence of demand beyond one or two community threads.

## What past winners show (and what they do not)

Source: Atlassian's Codegeist 2025 winners post, https://www.atlassian.com/blog/developer/meet-the-winners-of-codegeist-2025-atlassian-williams-racing-edition [full].

- Software Teams: Secure Notes for Jira (1st), Sherlock Sync (2nd), AI Backlog for Jira (3rd).
- Business Teams: Frank. (1st, HR information in Jira and Confluence), Sidekick4All (2nd), File Field Cloud (3rd).
- Specialized Industries: FleetOps (1st), YardMaster (2nd), Compliant Workflows for Jira (3rd).
- Five of the nine podium apps also took a bonus prize (AI Backlog, FleetOps, Frank., Sidekick4All, YardMaster in Best Rovo Apps; File Field Cloud in Runs on Atlassian). Immutable Ledger for Jira took a bonus but no podium place.

The post gives no judge comments, so the following are my inferences, not facts:

- Podium apps are whole products with one obvious screen, not engines. "Secure notes inside Jira" can be understood in one sentence. I1 and I6 are engines with a thin UI; that is a Design-criterion risk.
- Specialized Industries winners were operational verticals (fleet, yard, regulated workflows) pitched with domain vocabulary. I6 enters that category with no domain insider.
- Podium and bonus overlap heavily, so a bonus layer is worth a day. It does not substitute for the core.
- An audit-themed app (Immutable Ledger) and a compliance app (Compliant Workflows) were both rewarded in 2025, which means I6's theme is proven but also already used.

I could not read the 2026 Devpost rules page (HTTP 403 to my fetch tool). The one-bonus-per-project rule, video length and install requirements are therefore unverified by me. A team member must read the rules page in a browser today.

## I1 SpecPin

**Strongest point.** The hypothesis is committed before the code: a 12-edit suite, a kill line, a named list of expected misses, and an in-demo baseline (page-level mode) that the judge can watch lose. That is rare in a hackathon entry and it maps directly onto "not a single hardcoded demo path". It also matches the theme literally: context (the spec version) attached to the work item.

**Serious weaknesses.**

- Demand is thin and the proposal says so. One community question and an adjacent 121-vote ticket do not show that teams keep acceptance criteria on a Confluence page rather than in the issue. Many teams copy criteria into the issue precisely because of this problem. The impact case rests on an unmeasured share of teams.
- The 12-edit suite is written by the people who write the differ. Passing 12 of 12 on a 3-section page shows the code matches its authors' expectations, not that it works on real specs. Tables, macros, nested expand blocks and included pages are where real specs live, and "table-cell edit" is already listed as an expected miss. A judge who pastes a real spec with a requirements table gets whole-page fallback, which is the baseline.
- Spike B is the whole product. Showing before/after text needs the body of the old version. I found a community report that the v2 version endpoint returned no body and the v1 `version` parameter returned an empty body (https://community.developer.atlassian.com/t/get-body-of-a-page-through-api-v2/67966 and related threads, [abstract], several years old). The current v2 reference may have fixed this; my fetch of it was truncated and I could not confirm. If old bodies are not retrievable, the "never store bodies" rule must be dropped for the pinned sections or the before/after view goes. Decide this on day 1, not day 4.
- Event size. A Requirement Yogi Cloud release note says Atlassian does not deliver events larger than 200 kB and drops them silently (https://docs.requirementyogi.com/cloud/february-2026, [abstract]). The page-updated event carries no body, so this probably does not bite, but it is a third-party claim worth one check.
- Auto-pin on "In Progress" assumes the app can find the linked page. Links can be remote links, smart links in the description, or a Jira macro on the page. Each is a different lookup. The proposal names none. Pick one (remote links) and say the others are unsupported.
- Cross-product install. Forge multiple-app compatibility exists: one required app, the other optional, connected after install, shared installation id (https://developer.atlassian.com/platform/forge/app-compatibility/, [full]). The page does not say whether triggers from the optional product are delivered, and I could not confirm its release status. Spike A is correctly placed on day 1. The same page says such apps can be Marketplace-listed only as paid, which supports the proposal's decision to skip the Marketplace bonus.
- Design risk: an issue panel plus a byline is small. It needs one screen a judge remembers, and the section-level before/after diff is that screen. Do not cut it to plain text.

**Prior work that undercuts novelty.**

- Spec Watch for Jira and Confluence, reverse direction (Jira change flags the page), https://marketplace.atlassian.com/apps/1632122965/spec-watch-for-jira-and-confluence [abstract].
- Linked Docs Review, also Jira to Confluence, line-level stale detection, Forge, 2 installs, version dated 10 Dec 2026, https://marketplace.atlassian.com/apps/2245805503/linked-docs-review [full]. The proposal does not cite it. Two apps now cover the mirror image; a judge will see "the other direction of an existing idea", not a new category.
- Page-level notification is achievable without any app: Confluence automation has a page-edited trigger (https://support.atlassian.com/cloud-automation/docs/triggers-in-confluence-automation, [abstract]) and community threads describe webhook or ScriptRunner routes to comment on the linked issue (https://community.atlassian.com/forums/App-Central-questions/Generate-an-automatic-comment-on-a-Jira-issue-when-a-linked/qaq-p/1425424, [title only]). So the page-level baseline is real and native-ish; only section routing and the pinned version are new.
- Requirement Yogi has change notification to watchers in its Data Center line (RY-688, [abstract]); Cloud behaviour unconfirmed. The proposal's plan to install the trial on day 1 is right.
- Page Change Comments for Confluence forces a reason on each edit, https://marketplace.atlassian.com/apps/3098946454/page-change-comments-for-confluence [full]. Adjacent, not a rival.
- I found no 2026 Devpost entry on this idea, but one search is not evidence of absence.

**Falsifiable?** Yes for the technical claim, and well specified. No for the theory of change: "teams can stop watching whole pages" is not tested by anything in the plan. Add one outsider task on day 7: give someone the seeded page and a real page of their own and record what gets flagged.

**Bonus target.** `rovo:mcp` is Preview; external clients need a site admin to enable exposure per installation, and from 5 Jan 2027 apps with `rovo:mcp` must define `app.rovo` metadata or deployments may be blocked (https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/, [full]). Judging reportedly runs into January (third-party listing, unverified), so add that metadata now. One read tool over the pin index is credible for the MCP bonus. A Rovo agent that "explains whether the change matters" would be an LLM veneer; keep it out of the core.

**Feasibility in 8 days.** Achievable if both day-1 spikes pass. If Spike B fails and bodies cannot be stored, stop and pick again.

## I4 Told Under

**Strongest point.** The only proposal with a sentence a non-technical judge repeats afterwards: "we corrected the refund article; which customers were told the old thing?" Pinning is a side effect of something agents already do, so there is no habit to build. I found no existing app or built-in feature that produces this list. JSDCLOUD-13797 confirms customers cannot even subscribe to article updates (https://jira.atlassian.com/browse/JSDCLOUD-13797, [abstract]).

**Fatal or serious weaknesses.**

- No one was found asking for it. The proposal admits the need is inferred. The nearest evidence I found is about notifying customers or agents that an article changed, in JSM and in Zendesk (https://support.zendesk.com/hc/en-us/community/posts/4414242586906-Notifications-for-updated-content-in-articles, [abstract]), which is a different job. Absence of rivals plus absence of requests usually means low demand, not an overlooked gap.
- The behavioural kill condition is unresolved and the proposed check is weak. Three conversations with a campus IT helpdesk, which may not use JSM or a customer-facing knowledge base at all, will not tell you whether commercial support agents link or paste. Agents also use canned responses, which contain pasted text. If the answer is "paste", coverage is near zero and the app is a demo of a seeded scenario.
- Install path on a fresh site is the worst of the three: JSM project, Confluence, a knowledge-base space linked to the service project, articles created in it, then comments containing article links. The seeder has to create or link all of that, and linking a KB space to a service project through an API available to Forge is unverified. If the judge must do it by hand, expect many judges not to.
- Three listed unknowns are each individually able to sink it: public/internal flag, portal URL to page id, whether KB articles on the judge site are ordinary pages. Portal article links are not plain Confluence URLs, so link parsing is not a regex job.
- Most support corrections are whole-article or one-line; section hashing adds little here. Without anchors the app falls back to "the page changed", which is a join between a comment-link table and a page-version table. Useful, but thin for the Technological Implementation criterion.
- It reads customer conversations. Scopes will look broad to a judge even if storage is narrow.
- The one-click output is an internal note. The customer still has the wrong information; the app stops one step short of the outcome its pitch promises. That is a defensible safety choice but it weakens the impact claim.

**Prior work.** None found that does this in JSM (two searches; not exhaustive, and I did not search the Marketplace UI). Zendesk community threads show a long-standing request for article-update notifications and manual workarounds ([abstract], URL above). Spec Watch and Linked Docs Review are the nearest mechanisms in the Atlassian ecosystem and point the other way.

**Falsifiable?** The seeded 5-of-12 test is falsifiable but nearly tautological: the seeder writes the links the parser reads. The claim that matters, that agents link articles often enough for coverage to be useful, is falsifiable in principle and not tested by this plan in any way a judge would accept.

**Bonus target.** Same MCP or Rovo read action as I1; same caveats.

**Feasibility in 8 days.** Poor as a standalone project for a team new to Forge. Reasonable only as a pivot from I1's engine, and only if the day-1 spike (public comment with an article link, read from Forge, on a site set up from scratch in under five minutes) passes on the first attempt.

## I6 Sample Sheet

**Strongest point.** Jira-only for the core, pure-function checks with unit tests, honest "cannot determine" output, and a disclaimer on every page. It is the entry least likely to fail on a judge's site. The problem thread is recent and specific (https://community.atlassian.com/forums/Jira-questions/How-do-you-prepare-change-management-evidence-from-Jira-for/qaq-p/3268057, [abstract]).

**Serious weaknesses.**

- The headline feature is small. A seeded generator over a sorted id list plus a population hash is an afternoon's work. Recording the seed so a selection can be reperformed is standard audit practice already (an IT audit sampling guide says so: https://nhimg.org/it-audit-sampling-guide, [abstract]), and auditors typically draw their own sample from a population the client supplies. A tool that lets the auditee draw the sample solves the wrong side of the table. The proposal has no practitioner to confirm or deny this, and says so.
- The hypothesis is not a real test. "Same seed gives the same sample" is true of any seeded generator. "Checks find every planted exception" is circular: the team plants what the checks look for. Neither can fail in a way that teaches anything. The only informative metric is the "cannot determine" rate on a messy hand-made project, and it is listed last.
- Crowded neighbourhood: Issue History Export, Auditforge, Change Decision Evidence for JSM (proposal's own list), plus Sphior Ledger, whose listing claims mapping of changes to SOC 2, ISO 27001 and J-SOX ITGC controls with control-scoped evidence (https://marketplace.atlassian.com/apps/4197217154/sphior-ledger-for-jira-config-audit-log-change-history, [abstract], vendor claim), plus vendor articles on audit history reports (https://community.atlassian.com/forums/App-Central-articles/How-to-Generate-Jira-History-Reports-for-Audit-Security-and/ba-p/3190377, [abstract]). Immutable Ledger for Jira and Compliant Workflows for Jira were both rewarded at Codegeist 2025. Judges have seen this theme.
- Native sampling is weak but exists as a known workaround: an Atlassian community article covers randomly selecting N work items with Automation and notes there is no sampling without replacement (https://community.atlassian.com/forums/Automation-articles/Automation-concepts-Randomly-Selecting-N-Work-Items/ba-p/3102219, [abstract]). That supports the gap, modestly.
- Two tracked Jira tickets on the underlying gap are In Progress, by the proposal's own account. Part of the value may ship natively.
- Seeded history is all dated install day and authored by the app. Approver-versus-implementer cannot be shown on a single-user judge site. The demo therefore shows three of four checks on synthetic data created seconds earlier.
- Presentation: a Confluence table of pass/exception rows is the least watchable five minutes of the three. Specialized Industries rewards domain voice and the team has none.
- No shared code with I1 or I4, so no fallback.

**Falsifiable?** Not meaningfully, as above. To make it falsifiable, the claim would have to be "an analyst reproduces a reviewer's 20-ticket evidence pack in under N minutes versus the screenshot method", measured with a real analyst. The team cannot run that in 8 days.

**Bonus target.** An MCP or Rovo read action over stored results is feasible and unremarkable.

**Feasibility in 8 days.** High for the code. Low for a podium place.

## Ranking and recommendation

1. **I1 SpecPin.** Commit, conditional on day-1 spikes A and B. Changes I would insist on: cite Linked Docs Review and the Confluence-automation route in the baseline; define which link type auto-pin reads; add at least one table-bearing section to the 12-edit suite so the known miss is measured rather than asserted; keep the visual section diff as the hero screen; add `app.rovo` metadata if `rovo:mcp` is used; add an outsider test on a non-seeded page.
2. **I4 Told Under.** Do not start it as the main project. If spikes for I1 pass, I4's listing view is a possible day-6 extension only if a JSM site with a linked KB can be seeded automatically, which I doubt. If the team is drawn to its story, run its kill spike on day 1 in parallel with I1's and decide that evening; the engine is shared so one day is the total cost.
3. **I6 Sample Sheet.** Drop unless someone on or near the team has worked an IT audit. Without that person it is a tidy utility entering the category that most rewards insider knowledge.

Disagreement worth recording: on story alone I4 beats I1, and Innovation plus Presentation are 40% of the score. I rank I1 first because an app a judge cannot get running on a fresh site scores near zero on Technological Implementation and Design regardless of story, and I4 carries three unverified platform assumptions against I1's two.

## Limits of this review

- Marketplace listings were read through a summarising fetch tool, not installed. Feature statements are "the listing says", not "the app does".
- Two community threads returned only their titles; I have cited them as existing questions and nothing more.
- The Codegeist 2026 Devpost rules were not readable from here. Bonus-stacking, video length and judge-site details (including whether Rovo is available to judges) are unverified.
- The Confluence v2 reference for historical page bodies could not be read in full; the old-version-body risk is based on dated community reports and must be settled by the day-1 spike.
- Search coverage was roughly two queries per idea. "No rival found" means exactly that.
