# Gap map: Codegeist 2026 idea selection

Built from the five recon files in `docs/research/discover/recon/` plus 20 fresh checks made for this file. Every source was accessed on 2026-12-14.

## How to read this file

- **[full]** = the page or record was read in full. **[abstract]** = a search snippet, a model-written summary, or a truncated read. `WebFetch` returns a model-written digest, so exact wording from those pages should be re-checked before it goes into a submission.
- Each source carries the tool that found it: `WebSearch`, `WebFetch`, or `recon:<file>` when the claim is carried over from a recon file (the original mark and tool are in that file).
- "Not found" means not found in keyword searches. It never means "does not exist".
- A gap is kept only if it passes four tests: (a) users need it, (b) the judges' rubric rewards it, (c) existing apps, built-in features and visible 2026 entries have not done it, (d) public problem evidence and official Forge documentation both exist. A gap that fails (c) is dropped, however attractive.
- The 2026 project gallery is not public yet (the gallery page returned no entries), so (c) cannot be checked against this year's field except through the handful of 2026 Devpost pages a search engine has indexed.

## 1. What changed since the recon (new facts that moved the ranking)

| New fact | Effect | Source |
|---|---|---|
| **Requirement Drift Guard** (Dangel Studio, free, Forge, v2.7.0 dated 2026-09-04, 1 install) freezes a baseline on the first move to In Progress and flags later edits with a before/after diff and one-click acknowledgement. Watched fields are Summary, Description, Priority. The listing does not mention Confluence. | The "pin a baseline when work starts, diff, acknowledge" pattern already exists for Jira fields. Spec drift is novel only for the Confluence page side, and the pitch must say so. | https://marketplace.atlassian.com/apps/1056029412/requirement-drift-guard-field-change-tracking-for-jira [full] WebFetch |
| **Already Decided**, a Codegeist 2026 entry, records decisions from Jira comments and Confluence and comments on new issues that overlap a settled decision. **Deciorva**, another 2026 entry (Business Teams, MCP bonus), is a deterministic decision-review workspace. | Candidate 2 (decision memory) now has a direct rival inside this year's field, on top of Anchorr. | https://devpost.com/software/already-decided [abstract, search summary only; page returned HTTP 403] WebSearch; https://devpost.com/software/deciorva [full for the first ~5,000 characters of the story] curl |
| **Just History Blame** (Sendel, Confluence Cloud, v3.0.0 dated 2025-11-12, 2 installs) shows who wrote each section. **Page Change Comments for Confluence** (Ravenshift, v3.2.0 dated 2026-09-07) requires a change reason on page edits. | The two best-voted Confluence tickets in the recon (CONFCLOUD-5884, CONFCLOUD-6373) each have a Marketplace answer. "Why did this page change" is no longer an open gap on its own. | https://marketplace.atlassian.com/apps/2440536473/just-history-blame [full] WebFetch; https://marketplace.atlassian.com/apps/3098946454/page-change-comments-for-confluence [full] WebFetch |
| Offboarding is crowded: Offboarding Transfer Utility, Successor, Offboarding Map for Jira (v6.0.0 dated 2026-09-02, scans Jira and Confluence, shows who depends on a project, space, filter or dashboard), TeamBit Steward, Page Owner Manager. | The "what did a departing person own" problem from the recon is dropped. | https://marketplace.atlassian.com/apps/149495416/offboarding-map-for-jira [full] WebFetch; other four listings [abstract] WebSearch |
| JSM ships a Rovo knowledge skill (`/manage-knowledge-base`) that turns resolution steps from tickets into knowledge base articles. | The "reuse a good resolution" problem is dropped. | https://support.atlassian.com/jira-service-management-cloud/docs/manage-knowledge-bases-with-rovo/ [abstract] WebSearch |
| Rovo "Summarize changes" summarises edits to a page since the reader's own last visit; a newer version-history view lets Rovo summarise version history. An open bug says the version-history summary "is not working accurately". | This is the built-in baseline for any "explain what changed" feature. It is per reader and per page, not per issue, and it is an LLM summary. A Rovo agent that only explains a page change duplicates it. | https://support.atlassian.com/confluence-cloud/docs/summarize-changes-with-atlassian-intelligence/ [abstract] WebSearch; https://jira.atlassian.com/browse/CONFCLOUD-83967 [abstract] WebSearch |
| At least five indexed 2026 entries expose the same actions through `rovo:agent` and `rovo:mcp` (Passport Ready, Change History Export for Jira, 72 Hours, Deciorva, Agentic Work Manager). 72 Hours also uses a Teamwork Graph query. | The recon's guess that MCP is lightly contested is probably wrong: adding `rovo:mcp` over existing actions looks like the default move this year. An MCP entry needs tools that return something no other server returns. | https://devpost.com/software/passport-ready , https://devpost.com/software/change-history-export-for-jira , https://devpost.com/software/72-hours-breach-notification-for-jira-service-management , https://devpost.com/software/jeera-an-ai-agent-team-inside-jira [all abstract, search summaries] WebSearch |
| Rovo knowledge freshness is being worked from several sides: ROVO-730 (2 votes, Gathering Interest, created 2026-04-07) proposes a freshness page in Agent Studio; FreshPage, Stagbane Page Health Auditor and AI Hygiene Inspector are listed. | "Stale pages mislead Rovo" is crowded and its one JAC ticket has 2 votes. Dropped. | https://jira.atlassian.com/browse/ROVO-730 [full] WebFetch; listings [abstract] WebSearch |
| Version-bound read confirmations for Confluence are crowded (Comala Read Confirmations, Attestation Flow, Automatic Read Confirmations, AckDesk, Sealed, and others). One listing states that Confluence gives apps no pre-publish hook. | "People must acknowledge a changed controlled document" is covered. What those apps do not describe is routing the change to dependent Jira work. | Search over Marketplace listings [abstract] WebSearch |

## 2. Kept gaps, ranked

Ranking is by how well each gap survives all four tests under the team's constraints. It is a judgement from the evidence below, not a score.

| Rank | Gap | (a) Need | (b) Rubric fit | (c) Not done | (d) Buildable | 8-day verdict |
|---|---|---|---|---|---|---|
| 1 | G1 Issue pinned to a Confluence page version, section-level drift | Recurring, low volume | Strong | Narrow but open | Confirmed, with day-1 checks | Feasible |
| 2 | G2 Blast radius shown to the spec author before the damage | Medium (121-vote ticket) | Strong | Open | Likely, one API unverified | Feasible as part of G1 |
| 3 | G3 Spec-basis currency as release and QA evidence | Medium, inferred | Strong on "ship with confidence" | Open in the release apps read | Confirmed | Feasible as a thin layer on G1 |
| 4 | G4 Drift context as tools for agents (Rovo and MCP) | Inferred only | Bonus-track fit | Open in content, crowded in form | Confirmed (Preview) | Feasible, cheap |
| 5 | G5 Capstone supervision evidence | Not evidenced in Atlassian channels | Mixed | Open | Confirmed, but fresh-site seeding is hard | Risky |
| 6 | G6 Jira decisions never reach the Confluence decision report | Qualitative | Medium | Contested in the 2026 field | Confirmed for capture only | Feasible but weak on novelty |
| 7 | G7 Cross-product dependency read from the Teamwork Graph | Same as G2 | Bonus-track fit | Open among past winners | Preview, high risk | Stretch only |
| 8 | G8 Policy or runbook change reaching open business work | No first-hand evidence | Category option only | Open | Same code as G1 | Do not lead with it |

G1, G2, G3 and G4 are one product seen at four moments (developer mid-sprint, author at edit time, QA or release manager at sign-off, an agent at coding time). They are listed separately because each has its own evidence, its own baseline and its own failure mode, and the team has to choose which moment the five-minute video shows.

---

### G1. An issue does not know which version of its spec page it was built against

**Gap.** When a Confluence page that a Jira issue depends on is edited after work starts, nothing records which page version the issue relied on, nothing works out which sections changed since then, and nothing tells only the assignees whose issues depend on the changed sections.

**Who cares.** A developer or tester whose acceptance criteria live on a linked Confluence page. The moment: a product owner edits the page mid-sprint and the assignee finds out at review or QA.

**Evidence of need (a).**
- Four Community threads, 2019 to 2024, ask for the Jira issue to be told when its linked page changes; the answer each time is to watch both the page and the issue. https://community.atlassian.com/t5/Jira-questions/Jira-notification-if-confluence-page-was-changed/qaq-p/2625237 [full] and three others (recon:unmet-problems.md, section 2.1).
- The direct tickets are weak and must be reported as such: JRASERVER-71219 (1 vote, closed Low Engagement), CONFSERVER-59988 (1 vote, closed), JRACLOUD-19108 (3 votes, Won't Do, opened 2009). https://jira.atlassian.com/browse/JRASERVER-71219 [full] (recon:unmet-problems.md, section 1).
- No native Jira feature that flags a linked page as changed was found. https://community.atlassian.com/forums/Jira-questions/Updating-a-Confluence-Page-also-updates-quot-Updated-quot-Field/qaq-p/2682928 [abstract] WebSearch.

**Why the judges care (b).** It is a one-sentence gap inside the product, the pattern that holds for at least one podium project in every category of 2024 and 2025; the core is deterministic, which matches 4 of the 9 podium apps in 2025 having no LLM in the core; and it is a literal reading of "Build with context. Ship with confidence." (recon:past-winners.md, sections 5.1 and 5.4; inference from winners' own write-ups, since no judge rationale is published).

**What already exists (c), attacked.**
- Reverse direction, served twice: Spec Watch and Linked Docs Review flag the page when Jira changes. https://marketplace.atlassian.com/apps/1632122965/spec-watch-for-jira-and-confluence [full], https://marketplace.atlassian.com/apps/2245805503/linked-docs-review [full] (recon:marketplace-landscape.md, area a).
- Same pattern on Jira fields: Requirement Drift Guard (section 1 above). A judge who finds it will ask what is new. The honest answer is the source of truth: the requirement text is on a Confluence page, not in the issue description, and that listing does not mention Confluence.
- Requirement Yogi sets a suspect flag on its own requirement objects and its docs say linking Jira issues does not trigger suspects. https://docs.requirementyogi.com/cloud/suspects [full] (recon:marketplace-landscape.md). Whether its Jira app shows anything on the issue is unverified.
- Rovo "Summarize changes" (section 1 above) is per reader, not per issue.
- Past Codegeist: Sherlock Sync (2025, 2nd) goes code to docs; MergeMechanic and DesignOps Nexus (2025, unplaced) are drift-themed near neighbours (recon:past-winners.md, section 6). No indexed 2026 entry on page-to-issue drift was found in two searches of devpost.com [abstract] WebSearch. With the gallery unpublished this is weak evidence.
- Verdict: open, but only for the exact combination of page-version pinning, section-level diff and affected-assignee routing. A generic "linked page changed" notifier is not novel.

**Public data and buildability (d).**
- `avi:confluence:updated:page` carries `version.number` and no body; historical bodies come from `GET /wiki/api/v2/pages/{id}?version=N` with scope `read:page:confluence`; there is no diff endpoint, so the section diff is the team's code. https://developer.atlassian.com/platform/forge/events-reference/confluence/ [full] and the Confluence v2 OpenAPI file [full] (recon:forge-capabilities.md, sections 2 and 3).
- Store section hashes and version numbers, not bodies (240 KiB value cap). https://developer.atlassian.com/platform/forge/limits-kvs-ce/ [full] (recon:forge-capabilities.md, section 4).

**Risks that can sink it.**
- Events can take up to 3 minutes. Do not claim "within one minute". https://developer.atlassian.com/platform/forge/events/ [full] (recon:forge-capabilities.md).
- Editing a linked page can itself bump the issue's "Updated" timestamp and add a remote-link history entry (JRACLOUD-98238, JRASERVER-45184). Never use the issue's updated time as a drift signal. https://jira.atlassian.com/browse/JRACLOUD-98238 [abstract] WebSearch.
- Whether one manifest can take Confluence events and call Jira REST in the same handler is implied but not stated; which `body-format` values come back for old versions is untested (recon:forge-capabilities.md, sections 3 and 9). Both are day-1 spikes.
- Section diff on headings fails on pages with no headings, on renamed or moved headings, and on tables. Decide the fallback (whole-page hash) before the demo.
- Demand is low volume. A pitch that implies mass demand will not survive a judge's search.

**Fresh-site behaviour.** Needs a "create sample spec and three issues" button so the judge can edit one section and watch one of three issues turn amber.

**Demo measure.** Edit one section of a seeded page; exactly the issues pinned to that section are flagged with the changed text, and the others are not. Precision of routing is the claim, not speed.

**Category and bonus.** Apps for Software Teams. Bonus: MCP or Rovo agent through G4.

---

### G2. The spec author cannot see what an edit will hit

**Gap.** On the Confluence page there is no reliable view of which in-flight issues depend on the page, let alone on a given section, so the author edits blind. The existing fixes act after the edit, on the Jira side or on the reader.

**Who cares.** A product owner or analyst about to change acceptance criteria on a page that has issues In Progress against it.

**Evidence of need (a).**
- JRACLOUD-81075, list the issues linked to a Confluence page through JQL: 121 votes, 64 watchers, Gathering Interest; an October 2025 comment says the workaround function `issuesWithRemoteLinksByGlobalId` "started returning inconsistent results". https://jira.atlassian.com/browse/JRACLOUD-81075 [full] (recon:unmet-problems.md, section 2.1). This is the strongest voted signal in the spec-drift area.
- JRACLOUD-37505, linked pages in the issue navigator Links column: 89 votes. https://jira.atlassian.com/browse/JRACLOUD-37505 [abstract] (recon:unmet-problems.md).

**Why the judges care (b).** It moves the product from a notifier to prevention, which is a clearer "ship with confidence" story and gives the Design criterion a second surface (page byline) with a single job.

**What already exists (c), attacked.**
- Confluence shows Jira links on a page natively; that it lists status but not version-pinning or section is my understanding and is unverified here.
- Offboarding Map for Jira has a "who depends on this space, filter or dashboard" reverse view, for people and ownership, not for spec sections (section 1 above).
- "Impact Analysis for Jira" is about Jira configuration changes, not pages. https://marketplace.atlassian.com/apps/4251492671/impact-analysis-for-jira [abstract] WebSearch.
- No listing was found that maps a page section to dependent issues without a vendor requirement macro [abstract] WebSearch (one query).
- Verdict: open in the searches made.

**Public data and buildability (d).**
- `confluence:contentBylineItem` renders in the page byline, supports dynamic title, icon and tooltip, and has no Preview or EAP banner. https://developer.atlassian.com/platform/forge/manifest-reference/modules/confluence-content-byline-item/ [full] WebFetch.
- Confluence gives apps no pre-publish hook (stated by a vendor listing, [abstract] WebSearch; consistent with the events reference, which lists only after-the-fact events). So "before the damage" can only mean a count visible on the page while reading or before opening the editor, not a block on publish. Do not promise blocking.
- Reading an issue's remote links through Jira REST is the obvious way to build the index, but the reference page came back truncated today, so the endpoint and its scope are **unverified in this file**. https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-remote-links/ [abstract, truncated] WebFetch. Given the reported unreliability of the JQL function, the app should keep its own index built from link events and an explicit "pin" action.

**Risks.** If the index depends on a flaky lookup, the count is wrong and the feature destroys trust. An explicit pin by the developer is reliable but adds a manual step, which hurts first-run value.

**Demo measure.** The byline on the seeded page reads "3 issues in progress against v7"; after an edit it reads "2 of 3 affected".

**Category and bonus.** Software Teams; same bonus route as G1.

---

### G3. "Done against which version?" is missing from release and QA evidence

**Gap.** Release-readiness tools judge a version from Jira issue data, JQL criteria or human-attached links. None of those read uses the fact that an issue was built, reviewed or closed against a spec version that has since changed.

**Who cares.** A QA lead or release manager about to release a Jira version; the moment is the go/no-go check.

**Evidence of need (a).** Indirect. Release approvals are wanted (JRACLOUD-92893, 184 votes, In Progress at Atlassian; JRACLOUD-87149, 75 votes, cites ISO 27001 change management). https://jira.atlassian.com/browse/JRACLOUD-92893 [full] (recon:unmet-problems.md, section 2.4). No source shows a user asking for spec currency as release evidence. That link is the team's hypothesis.

**Why the judges care (b).** Trust, audit and compliance recur among winners (Secure Notes, Compliant Workflows, Immutable Ledger) (recon:past-winners.md, section 5.1). It also answers the recon's challenge that a release entry must name an evidence source the existing apps do not use.

**What already exists (c), attacked.**
- Release Gate for Jira: seven fixed rules on Jira issue data only. Release Readiness for Jira: user-defined JQL criteria and test evidence. Greenlight: human-attached evidence links and "issues reopened after approval". Jira's release page: builds, deployments, pull-request warnings, approvers. None lists spec-page version as an input. All four pages [full] (recon:marketplace-landscape.md, area c).
- This is a feature, not a product. As a standalone release gate it is candidate 4 again and is crowded. It is only defensible as a view over G1 data.

**Public data and buildability (d).** Jira version events including `released:version` and issue queries are confirmed. https://developer.atlassian.com/platform/forge/events-reference/jira/ [full] (recon:forge-capabilities.md, section 2). The view is a query over the G1 store.

**Risks.** Scope creep. A third surface in 8 days can cost the polish that Design (20%) and Presentation (20%) now reward.

**Demo measure.** A version page lists "2 of 9 issues were closed against a spec version that has since changed", with the changed sections one click away.

**Category and bonus.** Software Teams. No extra bonus by itself.

---

### G4. Agents act on the ticket without knowing its spec basis is stale

**Gap.** Coding agents and Rovo agents read a Jira issue and the current page. No tool tells them that the issue was written against an older version of that page, or which sections moved.

**Who cares.** A developer handing an issue to a coding agent, and the reviewer of the result.

**Evidence of need (a).** Inferred, and weaker than G1.
- Atlassian says external coding agents create work items, comment and update statuses through its MCP server, and Rovo Dev code review validates changes against acceptance criteria in Jira. https://www.atlassian.com/blog/announcements/atlassian-rovo-mcp-ga [abstract] WebSearch; https://www.atlassian.com/software/rovo-dev [full] (recon:marketplace-landscape.md, area e).
- One search found no documented staleness check in the Atlassian MCP material [abstract] WebSearch. No user thread asking for this was found. Treat the need as a hypothesis the demo has to make believable.

**Why the judges care (b).** Two bonus definitions are met by one set of actions: `rovo:agent` with actions, and `rovo:mcp`, which is a list of existing action keys (recon:bonus-track-winners.md, sections 2 and 7; recon:forge-capabilities.md, section 7).

**What already exists (c), attacked.**
- The form is crowded: at least five indexed 2026 entries expose shared actions through both modules (section 1 above). The Rovo bonus went to podium apps 3 of 3 times in 2024 and 5 of 6 in 2025 (recon:bonus-track-winners.md, section 5), so a bonus is unlikely to rescue a weak core.
- The content is open: none of those entries is described as returning pinned-version drift data. Read through search summaries only.
- An agent that only "explains what changed" overlaps Rovo "Summarize changes". The tools must return the computed facts (pinned version, current version, changed section titles, acknowledgement state) and leave the wording to the caller.

**Public data and buildability (d).** `rovo:mcp` is Preview, up to 50 action keys, served at `https://mcp.atlassian.com/forge/<appId>`; external exposure is off by default and an admin must enable it; from 5 January 2027 apps with `rovo:mcp` must define `app.rovo` metadata. https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/ [full] (recon:forge-capabilities.md, section 7). Rovo credits are paid by the customer's organisation, which fits the no-budget constraint. https://developer.atlassian.com/platform/forge/forge-platform-pricing/ [full] (same file).

**Risks.** A judge's site may not have Rovo, and the admin toggle for external MCP is an install step judges may skip (recon:forge-capabilities.md, section 9). The core must be fully usable with no agent at all.

**Demo measure.** The same question ("is PROJ-12 safe to start?") answered from Rovo chat and from an external MCP client, both returning the same pinned-version facts.

**Category and bonus.** Software Teams. Primary bonus candidate: MCP or Rovo agents, one of them, since a submission can win one bonus (https://codegeist2026.devpost.com/rules [full], recon:bonus-track-winners.md).

---

### G5. A faculty guide cannot see evidence across many student teams

**Gap.** No Marketplace listing aimed at instructors supervising many student project teams was found; the nearest is a worklog-based contribution app with no education features.

**Who cares.** A faculty guide with many capstone teams, at the weekly review or at grading.

**Evidence of need (a): fails in Atlassian channels.**
- The one concrete faculty post (65 students, 18 scrum teams) is about licence cost. Two outreach posts on university use drew zero replies. https://community.atlassian.com/t5/Atlassian-Account-questions/What-can-I-do-if-I-have-students-I-want-to-see-a-project-and/qaq-p/2472257 [full] (recon:unmet-problems.md, section 5.4).
- Education research on capstone assessment exists but was seen only as snippets: https://repository.falmouth.ac.uk/6306/1/iticse_2025_wg_preprint.pdf [abstract], https://export.arxiv.org/pdf/2410.12114 [abstract] (recon:marketplace-landscape.md, area d). Not citable until read in full.
- The team can close this gap only with first-hand evidence: interviews with its own faculty guides, recorded with consent.

**Why the judges care (b).** Mixed. Specialized Industries has rewarded modelling a non-software process in Jira objects with visible domain knowledge, and the team has real domain access (recon:past-winners.md, section 5.1). Against that, no education winner exists in four verified editions, and an empty Marketplace segment may mean few paying customers, which weakens Potential Impact.

**What already exists (c).** Team Contribution for Jira (excentia, 8 installs, worklog based). https://marketplace.atlassian.com/apps/3918059695/team-contribution-for-jira [full] (recon:marketplace-landscape.md). A fresh search for student, classroom and grading apps returned only training-delivery apps [abstract] WebSearch. Open.

**Public data and buildability (d).** Jira changelog events and Confluence version authors are available; payloads mask users to accountIds (recon:forge-capabilities.md, sections 2 and 11).

**Risks that can sink it.**
- Fresh-site test. A judge's new site has one user. Per-person contribution evidence across several students cannot be seeded convincingly, because an app cannot act as other users. This is my inference from the trigger and action docs (handlers run as the app user) and needs a spike before anyone commits.
- Activity counts are a gameable proxy for contribution, and the data is about identifiable students. The demo must use synthetic teams, and the product must present evidence for a human to weigh, not a score.

**Demo measure.** For a seeded set of teams: which teams have had no linked evidence for a milestone in N days. Team-level signals survive the one-user problem better than person-level ones.

**Category and bonus.** Specialized Industries. Teamwork Graph is a natural but high-risk fit.

---

### G6. A decision made in a Jira comment never reaches the Confluence decision record

**Gap.** The Confluence Decision report only reads decisions set on Confluence pages. Decisions recorded in Jira stay in Jira.

**Who cares.** A delivery lead or architect asked, months later, why an option was chosen.

**Evidence of need (a).** An accepted Community answer (2025) confirms the report does not read Jira decisions and that no feature request seems to exist. https://community.atlassian.com/forums/Jira-questions/Do-decisions-in-Jira-snyc-to-Confluence-decision-reports/qaq-p/3106288 [full] (recon:unmet-problems.md, section 2.3). A practitioner thread describes decisions "buried in comments". JAC demand is about 10 votes at best (same section).

**Why the judges care (b).** Medium. Connected context across two products, but capture tools are a familiar shape.

**What already exists (c), attacked hard.**
- Built-in decision element, Decision report macro, Decisions blueprint, Rovo Decision Director; Decision Log for Confluence, Simple Decision Log for Jira (5 installs), Decision Register for Jira; Anchorr claims the contradiction check (1 install) (recon:marketplace-landscape.md, area b).
- A Community answer (February 2026) says the decision element can be used in Jira comments and found with JQL, with a manually triggered automation to create a page. [abstract] WebSearch.
- 2026 field: Already Decided and Deciorva (section 1 above).
- What is left: a deterministic bridge that mirrors explicit decision elements from Jira into a Confluence register with back-links. Contradiction detection has no non-LLM primitive and no documented user request, and is the part a rival already ships.
- Verdict: the open slice is narrow and plain. As a headline idea this is weaker than it was before today's checks.

**Public data and buildability (d).** `avi:jira:commented:issue` and Confluence page writes are confirmed (recon:forge-capabilities.md, section 2). Capture is feasible in 8 days. The warning half is not, without an LLM.

**Demo measure.** A decision marked in a Jira comment appears in the Confluence register with a link back, with no manual step.

**Category and bonus.** Software or Business Teams; Rovo agent bonus at best.

---

### G7. Nobody has shipped a Codegeist app that actually reads cross-product relationships from the Teamwork Graph

**Gap.** A bonus-track gap, not a user gap: the "which issues, people and teams hang off this page" question answered through a multi-hop Teamwork Graph query instead of REST remote links.

**Who cares.** The judges of the Teamwork Graph bonus; users only if it gives a better answer than G2's own index.

**Evidence (a, b, c).** Two of 308 entries in 2025 named Teamwork Graph and neither called its API; Graph Goose mapped entities with JQL and called the APIs "upcoming". https://devpost.com/software/graph-goose-your-teamwork-graph-mapped-to-the-real-world [full] (recon:bonus-track-winners.md, section 4.3). In 2026 at least one indexed entry (72 Hours) says it uses a Teamwork Graph query [abstract] WebSearch, so the track is not empty.

**Public data and buildability (d).** The read API is Preview, `asUser()` only, per-object-type scopes, org-admin install, no raw Cypher for new apps, and missing scopes return empty results with no error. https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/requestTeamworkGraph/ [full], https://developer.atlassian.com/platform/teamwork-graph/querying-ingested-data/ [full] (recon:forge-capabilities.md, section 8). By inference it cannot be called from event or scheduled triggers, so it cannot drive detection, only a UI or agent view.

**Risks.** A judge who installs without granting graph scopes sees an empty panel and no error. What the graph returns on a fresh site is unknown. Budget 1 to 2 high-variance days.

**Verdict.** Stretch goal only, after a day-2 spike returns non-empty data on the Codegeist development site. Never the core.

---

### G8. A policy or runbook page changes while business work that relied on it is still open

**Gap.** The G1 mechanism applied to business teams: an HR policy, legal template or service runbook is edited while requests handled under the old text are still open.

**Who cares.** A service desk or HR operations lead. The moment: the week a policy changes.

**Evidence of need (a): not established.** The recon found only vendor and Atlassian marketing content for HR, marketing, legal and finance, and no first-hand thread (recon:unmet-problems.md, section 4.2). A manufacturing engineering-change thread (2021, unanswered) shows the same shape in another domain. https://community.atlassian.com/t5/Jira-questions/ECO-Management-in-Jira/qaq-p/1844107 [full] (same file, section 5.2). One thread is thin.

**What already exists (c).** The people side (readers must re-acknowledge a changed page) is crowded with read-confirmation and document-control apps (section 1 above). Routing the change to open work items was not found.

**Verdict.** It is a category re-skin of G1, not a separate idea. Its use is tactical: if the team has evidence that Software Teams is the most contested category, the same code could be entered under another one. Per-category submission counts are unverified (recon:past-winners.md, open problem 2), so there is no data to justify the switch, and a domain story with no first-hand evidence is the profile of the non-winners sampled in 2025. Do not lead with it.

## 3. Dropped gaps (failed test c or d)

| Dropped | Why | Source |
|---|---|---|
| Release readiness gate as a product (candidate 4) | A free Rovo agent already returns GO / NO-GO; two more apps do evidence and approvals; native release approvals are In Progress | recon:marketplace-landscape.md area c; recon:unmet-problems.md section 2.4 |
| Contradiction warnings against past decisions (half of candidate 2) | Anchorr and the 2026 entry Already Decided; no non-LLM primitive; no documented user request | Section 1; recon:marketplace-landscape.md area b |
| Section-level blame and mandatory edit reasons for Confluence | Just History Blame; Page Change Comments for Confluence | Section 1 |
| Doc is stale because Jira moved (staleness by linked work) | Spec Watch and Linked Docs Review do this direction | recon:marketplace-landscape.md area a |
| Stale pages misleading Rovo | FreshPage, Stagbane, AI Hygiene Inspector; ROVO-730 has 2 votes; no API found that reports which pages an agent used | Section 1 |
| Requirement drift on Jira fields | Requirement Drift Guard, free | Section 1 |
| Ownership map when someone leaves | Five listings; automation-rule actors have no Forge scope per one listing | Section 1 |
| Resolved JSM ticket to knowledge article; merge duplicates | Built-in Rovo knowledge skill; merge has paid apps and is a plain feature | Section 1; recon:unmet-problems.md section 4.1 |
| Issue triage and code-review context | First-party Jira Triage Agent and Rovo Dev code review | recon:marketplace-landscape.md area e |
| Regulated document control (ISO 13485, 21 CFR, ASPICE) | Established paid vendors; no domain credibility in 8 days | recon:unmet-problems.md section 5.1 |
| Read-and-acknowledge on changed controlled documents | Crowded with version-bound read-confirmation apps | Section 1 |
| Duplicate-issue detection; cross-team dependency boards | First-party AI features; many dependency-graph apps | recon:unmet-problems.md sections 2.5 and 2.6 |

## 4. What the map says about the four candidates

1. **Spec drift detector (G1 to G4).** Still the best supported, and narrower than first stated. Three constraints follow from today's checks: state the direction (page to issue) and the source of truth (Confluence page, not issue fields) in the first sentence, because Spec Watch and Requirement Drift Guard each cover a neighbour; make routing precision the demonstrated claim, not notification speed; and keep the Rovo agent to reporting computed facts, because Rovo already summarises page changes.
2. **Decision memory (G6).** Weakened. It now has a rival in this year's field and the differentiating half needs an LLM.
3. **Capstone supervision (G5).** Open on the Marketplace, but it fails the need test in public sources and has an unsolved fresh-site problem. It becomes viable only with faculty interviews and a passing seeding spike.
4. **Release readiness gate.** Dropped as a product. Its one defensible piece survives as G3, a view over G1 data.

## 5. Questions the team should answer before committing (the map cannot)

- Who, by name and role, has had a spec change under them mid-sprint? Two or three short interviews (teammates' internship teams, a faculty guide running Jira projects) would convert "recurring, low-volume" public evidence into first-hand evidence, which winners such as Frank and FleetOps showed.
- What does the developer do today when the page changes, and how long until they notice? That is the baseline the video has to beat.
- How are issues linked to pages in practice: a pasted URL, a smart link, the "Confluence content" link, or a Jira macro on the page? The answer decides whether automatic pinning is possible or an explicit pin is needed.
- Which single moment does the video show: the developer (G1), the author (G2) or the release check (G3)? One, shown end to end, is better than three half shown.

## 6. Limits of this map

- Marketplace listings are vendor claims; no app was installed. Listings with 1 to 8 installs are weak competitors but still cost novelty.
- The 2026 gallery is unpublished. 2026 entries were seen only where a search engine had indexed them, mostly as summaries. Devpost blocked `WebFetch` (HTTP 403); one Devpost page was read with `curl`, and an attempt to query Devpost's project search was blocked by the session's permission policy and not retried. A systematic check of this year's field for a page-to-issue drift entry has therefore not been done.
- No hands-on Forge test was run. Every "confirmed" in column (d) means "documented", not "tried".
- The Rovo Chat baseline was not tested on a live site for any gap.
- Need for G3 and G4 is inferred, not documented by users. Need for G5 and G8 is not evidenced in the sources read.
- Vote counts are a snapshot from 2026-12-14.
