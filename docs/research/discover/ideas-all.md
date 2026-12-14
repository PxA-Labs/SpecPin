# All ideas and their fate

Date: 2026-12-14. Ten merged ideas went through five checks (two novelty checks, feasibility, rules and data handling, ground truth), three simulated judge panels on the five that survived, a pairwise tournament, an independent review of the top three, and a final citation check.

Reading notes:

- "Pass" and "fail" are the verdicts of AI critics working from web pages. No app was installed, nothing was built, no user was interviewed.
- Novelty means "not found in the searches made". It never means "does not exist". The 2026 gallery is not public.
- Sources: the top three are cited in `ideas-ranked.md`; every checked URL is in `citation-check.md`. Sources marked "carried" below were cited by an earlier agent and not re-opened.
- All dates of access are 2026-12-14.

## Summary table

| Id | Idea | Novelty | Feasible in 8 days | Rules and data | Problem evidence | Fate |
|---|---|---|---|---|---|---|
| I1 | SpecPin: issue pinned to a Confluence page version and sections | Pass, narrow (3 of 5) | Pass (4 of 5) | Pass | Pass (4 of 5), low volume | **Rank 1. Build.** |
| I4 | Told Under: who was sent the old article version | Pass (4 of 5) | Pass with unknowns (3 of 5) | Pass with tighter data handling | Pass, thin (3 of 5) | **Rank 2.** Day-1 spike only; pivot option. |
| I6 | Sample Sheet: reproducible sampling and checks for change tickets | Pass (3 of 5) | Pass, reduced scope (3 of 5) | Pass with a disclaimer | Pass (4 of 5), one thread | **Rank 3.** Jira-only fallback. |
| I7 | Revision of Record: work items pinned to a procedure revision | Fail (same code as I1; pattern exists in mirror image) | Pass (4 of 5) | Pass with cautions | Pass, low volume (3 of 5) | Not a separate entry. Optional wording switch inside I1. |
| I8 | Blast Radius on the Teamwork Graph | Fail | Fail (2 of 5) | Pass | Pass, low readiness (2 of 5) | Dropped. At most a 2-hour spike. |
| I2 | Done-Against ledger: spec version stamped at each transition | Fail as standalone | Pass as a 1 to 1.5 day layer | Pass with wording limits | Fail (no user asked) | Layer on I1 only, and only instead of the bonus layer. |
| I3 | Preflight: spec-basis facts as tools for agents | Fail as a headline (form is crowded) | Pass as a half-day layer | Pass with a prompt-injection caution | Fail (need inferred) | Kept as I1's bonus layer, reduced to one read action. |
| I5 | Policy Basis: JSM requests pinned to policy text | Pass, weak (3 of 5) | Pass (3 of 5) | Pass, most sensitive data | Fail | Dropped unless interviews confirm the decision moment. |
| I9 | Stale Copies: find text that still states the old sentence | Fail (2 of 5) | Pass if a search-delay test passes | Pass with permission filtering | Fail | Dropped. |
| I10 | Review Round / BriefPin for capstone supervision | Pass (4 of 5), but no market either | Fail (2 of 5) | Borderline, needs a human decision | Fail (1 of 5) | Dropped for this deadline. |

## Top three

See `ideas-ranked.md` for the full treatment. In one line each:

- **I1.** Best on Technological Implementation, which is also the first tie-breaker. Weak on Impact (low-volume demand) and Innovation (the baseline-and-flag pattern exists for Jira-item requirements and Jira fields). Depends on two day-1 spikes.
- **I4.** Best one-sentence gap and best novelty verdict. Nobody was found asking for it, the install path on an empty site is the hardest, and three platform assumptions are unverified.
- **I6.** Best first-hand problem statement. Served market, simple logic, a theme rewarded in 2025, and no practitioner on the team. Needs Jira only.

## I7. Revision of Record (Specialized Industries wording of I1)

- What it is: I1's code with a "started" status pin, a recorded decision per affected item (continue under old revision, re-execute, acknowledged) and a printable execution record.
- Why it is not ranked separately: the novelty check failed it. Flag plus disposition plus version record already ships in the opposite direction (Linked Docs Review, Spec Watch), and it adds nothing over I1.
- Evidence: a 2023 Community question about 16 IT processes run as SOPs asks how to "prove that the workflow version matched the document version at the time of execution"; no accepted answer (https://community.atlassian.com/forums/Jira-questions/Documenting-executing-and-tracking-SOPs/qaq-p/2492448 [full, curl]). CONFCLOUD-58288 has 6 votes [full, jira REST]. The thread is about IT processes, so it supports a regulated-IT wording better than a manufacturing one.
- Nearest rival: SOP Checklists & Compliance Audit (1 install). Its listing says "Your procedures live in Confluence or a PDF; the work happens in Jira" and does not mention page versions (https://marketplace.atlassian.com/apps/4022442378/sop-checklists-compliance-audit [full, curl]).
- What survives: the per-item execution record could be added to I1 in about half a day. Vocabulary and seed data can be a configuration switch.
- Constraint from the rules: two submissions must be "unique and substantially different" (rules page, [full, curl]). The same code under two categories would not qualify. Submit once.
- Dropped part: the Change Closeout add-on (2 days, depends on the Preview workflow validator).

## I8. Blast Radius on the Teamwork Graph

- What it is: on the spec page, show in-flight issues, assignees and teams that depend on it, from the app's own index and a Teamwork Graph read side by side.
- Why dropped: both novelty and feasibility failed. The API is Preview (https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/requestTeamworkGraph/ [full for Preview status, curl]). Recon reports it runs only as the viewing user, needs per-object scopes and an org-admin install, and returns empty results without an error when a scope is missing (carried). No query returning page-to-issue edges has been confirmed.
- New evidence against the hypothesis: BugSieve, a Codegeist 2026 entry that reads the graph, tells its users that "new items can take up to an hour to reach the graph" (https://devpost.com/software/bugsieve [full, curl]). The idea's "5 of 6 edges within 15 minutes" is therefore likely to fail on a freshly seeded site.
- The user question is already answered by I1's byline item.
- If the team wants the Teamwork Graph bonus anyway: a 2-hour spike on day 2 after I1's spikes pass; keep the code only if the same query returns data on two separate fresh sites; tick the bonus only if a real graph read appears in the recorded demo.

## I2. Done-Against ledger (layer on I1)

- What it is: each status change of a pinned issue is stamped with the page version and section hashes in force; a version view answers "2 of 9 issues were closed against spec sections that have since changed".
- Why not standalone: release gates on Jira data are crowded (Release Gate for Jira is a Rovo agent returning GO, GO WITH RISKS or NO-GO; Release Readiness for Jira uses JQL criteria and a locked decision record; both listings [full, curl]). HistoryPro already derives a page baseline from Jira status [full, curl]. The supporting tickets ask for release approvals in general and are In Progress at Atlassian (JRACLOUD-92893, 184 votes [full, jira REST]). No user was found asking for spec currency as sign-off evidence.
- The one defensible claim: the two stale-basis issues look identical to the other seven on Jira's own release page, and no JQL can separate them because Jira stores no page version per issue. If the team cannot show that side by side, the layer adds nothing.
- Conditions: only after I1's days 1 to 5 are green; warn-only, no workflow validator (Preview, and the judge would have to edit a workflow); it replaces the agent layer, it does not join it.
- Wording: "append-only record with gap detection", not "tamper-proof", "audit-ready" or "evidence".

## I3. Preflight (bonus layer on I1)

- What it is: I1's computed facts as read-only actions (`preflight(issueKey)` returning pinned version, current version, changed sections, acknowledgement state), served to one `rovo:agent` and through `rovo:mcp`.
- Why not a headline: the form is this year's default. Recon found at least five indexed 2026 entries exposing shared actions through both modules (carried), and SpecGuard MCP, which describes itself as a Codegeist 2026 entry, already uses the words spec, drift, Jira, Confluence and coding agent (https://github.com/maomuxz/specguard-mcp [full for README, curl]). Its README compares code with the current spec and does not mention pinned versions, so the fact Preflight returns is different, but a judge will see similar packaging.
- Need: inferred only. No user thread was found.
- Environment risk: `rovo:mcp` is Preview; external exposure is off by default; `app.rovo` metadata is required from 5 January 2027, which is the first day of judging (rules page and module page, both [full, curl]). The free developer site has no Rovo; a demo site from `forge site provision` does (developer forum reply and docs page, both [full, curl]). Whether judges' sites have Rovo is unknown.
- Kept as: one GET action, no write action, half a day on day 6, labelled optional in the video. Claim that the panel and the agent return the same facts. Do not claim a change in agent behaviour unless the with-tool and without-tool trials (5 each, raw counts) are clean.
- Security note: section text returned to an agent is untrusted content written by a page author. Return facts by default and delimit any quoted text.

## I5. Policy Basis

- What it is: an admin maps each JSM request type to a policy page; the version is pinned when a request is created; a section change flags open requests raised under the old text, with an "apply old / apply new" record.
- Why dropped: no problem evidence. The one thread cited for it is a one-line request for an engineering-change plug-in with bill-of-materials management, which does not support this idea (https://community.atlassian.com/t5/Jira-questions/ECO-Management-in-Jira/qaq-p/1844107 [full, curl]). The decision moment ("which rule applies?") may not exist if staff always apply the current policy.
- It also handles the most sensitive data of any idea (HR and finance requests).
- Revivable only by 3 to 5 conversations with service-desk staff, held on days 1 to 2, not day 7. If kept, fold it into I4 as a second pin source.

## I9. Stale Copies

- What it is: when a sentence on a "source of truth" page changes, search Confluence and Jira for the old sentence and list where it still appears.
- Why dropped: novelty failed. Linked Docs Review already "lists the stale lines that still state the old value" for Jira-driven changes, bulk find-and-replace apps preview every match across spaces, and Content Coherence finds contradicting and duplicate pages (all three listings [full, curl]). The method is exact-phrase search plus a string compare, which is thin for the first rubric criterion. The only thread cited is about duplicate component IDs, not stale copies (https://community.atlassian.com/forums/Confluence-questions/How-to-use-Rovo-to-check-for-duplicate-text-on-confluence-sites/qaa-p/3165722 [full, curl]).
- It was kept in earlier rounds as the pin-free fallback if I1's cross-product spike failed. That reasoning does not hold: it needs Confluence events and Jira search in one app, the same dependency as I1. I6 is the real fallback.

## I10. Review Round / BriefPin for capstone supervision

- What it is: a teams-by-criteria grid for a faculty guide with many capstone teams, showing whether evidence exists for each rubric criterion and which teams submitted against a superseded rubric section.
- Why dropped for this deadline: feasibility failed (several projects and spaces to seed, a rubric parser, evidence rules, a grid, and I1's engine underneath). Public problem evidence is absent: the one faculty post found is about licence cost (https://community.atlassian.com/t5/Atlassian-Account-questions/What-can-I-do-if-I-have-students-I-want-to-see-a-project-and/qaq-p/2472257 [full, curl]), and the one paper found concerns a GitHub-based course (https://arxiv.org/abs/2410.12114 [abstract, curl]).
- The team's own experience is real domain access, but it is one data point, and the real baseline is the LMS, not Jira.
- Human decision needed before any interviews: see `human-checks.md`.
- Cheap way to keep the angle: show a rubric page as a second seed scenario for I1 in the write-up.

## Ideas dropped before the checks

| Idea | Reason |
|---|---|
| Decision memory (candidate 2) and the Decision Register Bridge | Direct rivals in this year's field: Already Decided captures `DECISION:` lines and flags new issues that would reopen them (https://devpost.com/software/already-decided [full for the description, curl]); Deciorva is a decision-review workspace entered for the MCP bonus (https://devpost.com/software/deciorva [full, curl]). Marketplace rivals and a built-in Rovo feature exist (carried). The contradiction check has no non-LLM method. |
| Release readiness gate as a product (candidate 4) | Crowded: Release Gate for Jira, Release Readiness for Jira, the native release page, and native approvals In Progress. Only the spec-version column survives, as I2. |
| Per-student contribution scoring (candidate 3 as first stated) | Personal data about identifiable students, activity counts are easy to game, and it cannot be seeded on a one-user judge site. |
| Handover delta on reassignment | No request found; a fourth surface on I1; reassignment between real users cannot be shown on a one-user site. |
| Change Closeout as a standalone entry | One thread, no voted ticket, depends on the Preview workflow validator. |
| Basis Check skill as a separate entry | Merged into I3. |
| Duplicate drafts of the spec-pin core and of the ledger | Merged into I1 and I2. |
| Section-level blame; mandatory edit reasons; stale pages misleading Rovo; offboarding ownership map; resolved ticket to knowledge article; triage and code-review context; regulated document control; read-and-acknowledge | Each already has Marketplace apps or a first-party feature (carried from `gap-map.md`, section 3). |

## What the four original candidates became

1. Spec drift detector: survives as I1, narrower than first stated (page to issue, section level, facts not LLM explanations). I2, I3, I7 and I8 are layers or wordings of it.
2. Decision memory: dropped.
3. Capstone supervision evidence: dropped for this deadline (I10); individual scoring rejected outright.
4. Release readiness gate: dropped as a product; one view survives as I2.
