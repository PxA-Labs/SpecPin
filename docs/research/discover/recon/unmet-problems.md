# Unmet problems reported by Atlassian users

Recon for Codegeist 2026 idea selection. Access date for every source: 2026-12-14.

## How to read this file

- **[full]** = the page or record was read in full. **[abstract]** = only a search snippet, a model-generated summary of the page, or a truncated read.
- **Tools.** `WebSearch` found the sources. `WebFetch` read jira.atlassian.com (JAC) ticket pages and Marketplace listings. Community threads return only a title through `WebFetch`, so they were read as public HTML with `curl`. Vote counts and statuses for JAC tickets come from the public, anonymous JAC REST API (`/rest/api/2/search`, `/rest/api/2/issue/<KEY>`) via `curl`. No login, no agent-reach calls.
- **Votes are a snapshot** taken 2026-12-14 and will drift.
- **Thread dates** marked "markup" are the earliest timestamp found in the page HTML. They are probably the post date but were not confirmed on the rendered page. Where the markup gave no usable value the date is "unverified".
- **Poster names are omitted.** Roles are given only where the poster stated them.
- **Vendor bias.** Many Community answers and "App Central" articles are written by app vendors. They are used here only as evidence that a vendor sees a market, never as evidence of how big a problem is.

## 1. The headline result: where the votes actually are

Before the individual pain points, one structural finding that should discipline every idea on the table.

The most-voted open suggestions on JAC are almost all about configuration, UI and admin control, not about connected context.

| Product | Top open suggestions by votes (key, votes, created) |
|---|---|
| Jira (JRACLOUD) | JRACLOUD-4812 default values of system fields (2798, 2004); JRACLOUD-85694 customise card fields in team-managed projects (2457, 2018); JRACLOUD-91595 milestones on roadmaps (2422, 2019); JRACLOUD-85680 issues from other projects on a team-managed board (1893, 2018); JRACLOUD-66760 pick a version from another project (1281, 2017) |
| Confluence (CONFCLOUD) | CONFCLOUD-46077 adjust font size (1278, 2017); CONFCLOUD-78513 nest macros (1225, 2019); CONFCLOUD-5095 inherited edit permissions (974, 2006); CONFCLOUD-6373 mandatory publish/edit comments (563, 2006) |
| JSM (JSDCLOUD) | JSDCLOUD-4328 view-only fields in portal (1726, 2016); JSDCLOUD-4698 outgoing email log (1520, 2017); JSDCLOUD-4685 merge issues (1235, 2017); JSDCLOUD-12765 canned responses (1179, 2023) |
| Rovo (ROVO) | ROVO-144 self-service cancel Rovo (376, 2025); ROVO-107 granular control over AI features (353, 2024); ROVO-230 index Confluence databases (217, 2025) |

Source: JAC REST search, `type = Suggestion AND resolution = Unresolved ORDER BY votes DESC`, top 30 per project [full], curl. Browse URLs follow the pattern https://jira.atlassian.com/browse/JRACLOUD-4812.

By contrast, the tickets that literally ask for the "connected context" behaviour in candidate idea 1 got almost no votes and were closed:

| Ticket | Ask | Votes | Outcome |
|---|---|---|---|
| JRASERVER-71219 (2020) | "Allow Jira Ticket to Watch a Linked Confluence Page" | 1 | Closed, Low Engagement |
| CONFSERVER-59988 (2020) | Send page-edit notifications to Jira tickets | 1 | Closed, Low Engagement |
| JRACLOUD-19108 / JRASERVER-19108 (2009) | Link a Confluence change to a Jira ticket; reporter uses Confluence for requirements | 3 | Closed, Won't Do |
| JSWCLOUD-17623 (2019) | Easier cross-project dependencies | 5 | Closed, Low Engagement |

Sources: https://jira.atlassian.com/browse/JRASERVER-71219 [full] WebFetch; https://jira.atlassian.com/browse/CONFSERVER-59988 [full] WebFetch; https://jira.atlassian.com/browse/JRASERVER-19108 [full] curl REST; https://jira.atlassian.com/browse/JSWCLOUD-17623 [full] WebFetch.

**How to read this honestly.** Low votes do not prove the problem is absent. JAC voting favours admins, the Data Center tickets predate the cloud migration, and the same ask keeps reappearing in Community Q&A (section 2.1). But it does mean nobody can claim "thousands of users are asking for this". The demand evidence for connected-context ideas is recurring, low-volume and qualitative. Any pitch must say so, or a judge who checks will find the gap.

## 2. Software teams

### 2.1 Requirements on a Confluence page change after the Jira issue was started

- **Who.** Developers and testers who track work in Jira while the requirement and acceptance criteria live on a linked Confluence page.
- **Moment it bites.** After a product owner or analyst edits the page mid-sprint. The assignee finds out at review or QA, not when the edit happens.
- **Evidence.**
  - A 2019 thread: requirements and acceptance criteria are "documented in confluence page"; the poster wants the Jira ticket to be told when the page changes because "the Development team tracks their work in JIRA". The only answer: watch both the page and the issue. https://community.atlassian.com/t5/Confluence-questions/Confluence-page-updates-to-be-reflected-in-the-linked-JIRA/qaq-p/1211759 [abstract, first ~1900 characters read] curl, markup date 2019-10-25.
  - A 2024 thread: "Is there any mechanism allowing to notify user (who is working or worked on this issue in past) if this linked confluence page was modified?" The answer points to ordinary page-watch emails. https://community.atlassian.com/t5/Jira-questions/Jira-notification-if-confluence-page-was-changed/qaq-p/2625237 [full] curl, markup date 2024-02-29.
  - A 2023 thread: "a user updates a document but a desc task is outdated"; wants a comment or Slack message when a linked page is updated. The answer points to the Slack integration doc. No accepted answer. https://community.atlassian.com/t5/Confluence-questions/Notify-JIRA-assignee-task-slack-when-linked-confluence-page-is/qaq-p/2366871 [full] curl, markup date 2023-05-22.
  - A 2020 thread asks how a Jira comment can capture "what has changed on a linked Confluence page". Zero answers. https://community.atlassian.com/forums/Jira-questions/Can-a-Jira-Issue-Watch-a-Confluence-Page/qaq-p/1408650 [full] curl, markup date 2020-06-17.
  - JRACLOUD-81075, "get the list of issues linked to specific confluence pages via JQL": 121 votes, 64 watchers, Gathering Interest, created 2023-05-12. The documented workaround is the `issuesWithRemoteLinksByGlobalId` JQL function; an October 2025 comment reports it "started returning inconsistent results". https://jira.atlassian.com/browse/JRACLOUD-81075 [full] curl REST. This is the strongest voted signal in this area: people cannot even reliably ask "which issues depend on this page".
  - JRACLOUD-37505, linked Confluence pages should appear in the Links column of the issue navigator: 89 votes, Gathering Interest, created 2014. https://jira.atlassian.com/browse/JRACLOUD-37505 [abstract, summary line only] curl REST.
- **What people do today.** Watch both page and issue and read the diff emails; paste requirements into the issue description; write Automation rules; use a script (an Adaptavist library script is mentioned in a search snippet, not read: https://community.atlassian.com/forums/App-Central-questions/Generate-an-automatic-comment-on-a-Jira-issue-when-a-linked/qaq-p/1425424 [abstract] WebSearch).
- **Existing apps that narrow the gap.**
  - Spec Watch for Jira and Confluence (vendor Arch Badger 500, Forge, v4.3.0 dated 2026-11-24). It works in the opposite direction: it flags the Confluence page when a watched Jira field (description, fix version, status) changes after the page's last edit. The listing does not mention page-version pinning or section diffs. https://marketplace.atlassian.com/apps/1632122965/spec-watch-for-jira-and-confluence [abstract, model summary of listing] WebFetch.
  - ArtUp Trace (ArtUp Labs, v2.1.0 dated 2026-09-28, 2 installs): flags "stale links" when a requirement changes after a link was confirmed and compares baselines, but for Jira issues only; Confluence is not mentioned. https://marketplace.atlassian.com/apps/2914407754/artup-trace-requirements-traceability-matrix-for-jira [abstract] WebFetch.
  - A comment on CONFCLOUD-6373 (2026-10-03) discloses a Forge app with per-version page approval and a "changed since approval" badge. App name not captured; unverified beyond the comment. https://jira.atlassian.com/browse/CONFCLOUD-6373 [full for description and last two comments] curl REST.
- **Assessment for candidate 1 (spec drift detector).** The problem is real and has been asked for since 2009, but it is low-volume, and the "page changed after approval/link" pattern has at least three recent small entrants. What none of the sources shows is the specific combination: pin the page version an issue was built against, diff by section, and tell only the affected assignees. That is the only defensible wedge, and the team must demonstrate it rather than a generic "page changed" notification.

### 2.2 Nobody can tell why a Confluence page changed

- **Who.** Anyone reading a spec, runbook or policy that several people edit.
- **Moment it bites.** Opening page history to find out which edit changed a requirement and why.
- **Evidence.**
  - CONFCLOUD-6373, "Option for making page-publish/edit comments mandatory": 563 votes, 286 watchers, 120 comments, Gathering Interest, created 2006-06-16. A 2021 Atlassian status update says it is not on the short-term roadmap. The description says that without it there is "no way to ensure that users enter comments to describe the purpose of their page edits". https://jira.atlassian.com/browse/CONFCLOUD-6373 [full for description and last two comments] curl REST.
  - CONFCLOUD-5884, page history should have an "annotated" (blame-style) view showing who edited each section and when: 167 votes, Gathering Interest, created 2006-04-09. https://jira.atlassian.com/browse/CONFCLOUD-5884 [full] curl REST.
- **What people do today.** Open version comparisons one pair at a time; ask in chat.
- **Why it matters here.** This is the best-voted evidence that the *meaning* of a page change is missing, not just the notification. It supports a section-level "what changed and who changed it" feature more strongly than section 2.1 supports a notifier.

### 2.3 Decisions get buried in comments and pages

- **Who.** Delivery leads, architects and programme managers on larger programmes.
- **Moment it bites.** Months later, when someone asks why an option was chosen or who approved a scope change.
- **Evidence.**
  - A Jira Cloud Admins discussion: decisions "often get buried in comments or spread across multiple issues and Confluence pages"; later it is hard to know "why a certain option was chosen", "who approved a major scope or design change", "what alternatives were considered". "Jira's change history shows what changed, but not always the reasoning behind it." They tried comments, labels and linked pages and "the context still gets fragmented". One reply: "I have the same challenges". Another suggests the Confluence decision macros, and floats a Rovo agent that crawls tickets for decisions. https://community.atlassian.com/forums/Jira-Cloud-Admins-discussions/Best-practice-for-tracking-key-decisions-and-major-changes-in/m-p/3195082 [abstract, first ~3000 characters read] curl, date unverified.
  - A 2025 thread asks whether decisions recorded in Jira reach Confluence decision reports. Accepted answer: no; the Decision report macro only reads decisions set on Confluence pages; Goals keep their own; "no feature request seems to exist". The asker falls back to linking issues into Confluence decisions by hand. https://community.atlassian.com/forums/Jira-questions/Do-decisions-in-Jira-snyc-to-Confluence-decision-reports/qaq-p/3106288 [full] curl, markup date 2025-09-09.
  - JAC has no well-voted decision suggestion. The best open ones are CONFCLOUD-59151 (10 votes), CONFCLOUD-79428 (9) and CONFCLOUD-80240 (6), all about the Decision report macro. JRACLOUD-89714, "Add support for decision making processes", has 2 votes and is closed Won't Fix. JAC REST search on summary ~ "decision" [full] curl.
- **What people do today.** Confluence decision macro and Decision report; a dedicated Jira project or issue type; structured comment templates; ADR pages.
- **Existing apps.** Simple Decision Log for Jira (vendor Small Batch, 5 installs, dated 2026-01-18): manual logging with timeline and audit trail; the listing does not mention automatic capture or contradiction detection. https://marketplace.atlassian.com/apps/1962325789/simple-decision-log-for-jira [abstract] WebFetch. Decision Log for Confluence exists (not read): https://marketplace.atlassian.com/apps/2435494237/decision-log-for-confluence [abstract] WebSearch.
- **Assessment for candidate 2 (decision memory).** The pain is described clearly by practitioners, and the Jira-to-Confluence decision gap is confirmed by an accepted answer. But JAC demand is near zero, and the differentiating part (warning that a new issue contradicts an old decision) is exactly the part that needs semantic judgement, which conflicts with the team's no-LLM-budget constraint. No source shows anyone asking for contradiction warnings specifically; that part is the team's hypothesis, not a documented request.

### 2.4 Release go/no-go

- **Who.** Release managers and teams with audit obligations.
- **Moment it bites.** Pressing "Release" on a Jira version.
- **Evidence.**
  - JRACLOUD-92893, "Add a approvals feature for when releasing versions": 184 votes, 108 watchers, created 2017-10-24, status **In Progress**. A November 2026 comment asks when it will roll out. https://jira.atlassian.com/browse/JRACLOUD-92893 [full] curl REST and WebFetch.
  - JRACLOUD-87149, "See date and time of approval of releases": 75 votes, **In Progress**, created 2023-10-26. Its description refers to "the recent introduction of the highly anticipated feature for approving releases" and says the timestamp is needed for ISO 27001 change management. https://jira.atlassian.com/browse/JRACLOUD-87149 [full] curl REST.
  - Atlassian KB: a user added as an approver to a release "won't be notified about it"; the workaround is an Automation rule with two web requests and a Base64 API token. https://support.atlassian.com/jira/kb/how-to-send-emails-approvers-of-jira-release-using-automation-for-jira/ [abstract, first ~1800 characters read] curl, page dated 2025-04-08.
  - JRACLOUD-43369, prevent closing an issue while its "is blocked by" issues are open: 517 votes, Gathering Interest, created 2015. JRACLOUD-87058, custom release-note templates: 497 votes, created 2014. JAC REST [abstract, summary lines] curl.
- **What people do today.** Release page warnings (unresolved issues, open pull requests), the built-in release approvers field, JQL checks, checklists on a Confluence page.
- **Existing apps.** Release Readiness for Jira (Toine.com B.V., v2.5.0 dated 2026-12-08): JQL criteria with thresholds and owners, linked test evidence, trend, and a locked accept/conditional/reject decision record tied to an evidence snapshot. https://marketplace.atlassian.com/apps/2207519188 [abstract] WebFetch.
- **Assessment for candidate 4 (release readiness gate).** This is the weakest of the four on novelty. Atlassian has release approvals in progress natively, and a Marketplace app updated six days ago already does evidence-based go/no-go with a decision record. The remaining gaps in the sources are narrow (approver notification, approval timestamps) and Atlassian is working on them.

### 2.5 Duplicate and similar issues

- **Evidence.** JRACLOUD-1633, "'find similar' feature to prevent creating duplicate issue": 167 votes, 106 watchers, created **2003-05-05**, still Gathering Interest. A 2015 Atlassian update says it is not on the roadmap and points to Marketplace apps. https://jira.atlassian.com/browse/JRACLOUD-1633 [full for description and last two comments] curl REST.
- **Who and when.** Anyone filing a bug; triagers cleaning the backlog afterwards.
- **Today.** Search before filing; AI "find similar work items"; several Marketplace apps (a November 2026 vendor comment on the ticket describes one that works only after creation).
- **Assessment.** Old, real, but now crowded with AI features. Not a good wedge.

### 2.6 Cross-team dependencies

- **Evidence.** A thread asks for "a simple and scalable way to manage cross-team dependencies" without extra plugins; replies agree native links are a flat list that is hard to follow across teams. https://community.atlassian.com/forums/Jira-questions/Best-way-to-manage-cross-team-dependencies-without/qaq-p/3212066 [abstract, first ~2500 characters read] curl, date unverified. JRACLOUD-22024, search for blocked/blocking issues: 220 votes, created 2010. JRACLOUD-85680, issues from other projects on a team-managed board: 1893 votes. JAC REST [abstract, summary lines; JRACLOUD-85680 description read] curl.
- **Assessment.** High votes, but the gap is a board/visualisation feature and the Marketplace is full of dependency-graph apps (vendors answer in the thread itself). Not a context problem a small team can own.

### 2.7 Handover and departures

- **Who.** Jira and Confluence admins; the teammate who inherits the work.
- **Moment it bites.** The week someone leaves, or months later when their pages have rotted.
- **Evidence.**
  - "When someone leaves the company... Filters they owned that others depend on, dashboards, open issues, component leads, automation rules... We've been doing it manually and it's honestly a nightmare, especially when the person left suddenly and nobody knows what they owned." A reply says it is mostly done manually, months or years later. https://community.atlassian.com/forums/Jira-questions/How-do-you-handle-Jira-asset-cleanup-when-an-employee-leaves/qaa-p/3254285 [abstract, first ~1900 characters read] curl, date unverified.
  - "Pages owned by that user (and any others that leave) go out of date. How do I list all pages owned by deactivated users?" Replies: known limitation; bulk change-owner is Premium/Enterprise only; a vendor app is offered. https://community.atlassian.com/forums/Confluence-questions/List-all-pages-owned-by-deactivated-users/qaq-p/2692460 [abstract, first ~1900 characters read] curl, markup date 2024-05-08.
  - An admin building governance automations found that the Automation change-owner action takes only a user picked from a dropdown, not a smart value. https://community.atlassian.com/forums/Confluence-questions/What-s-been-your-approach-to-pages-owned-by-Deactivated-users/qaa-p/3190776 [full] curl, date unverified.
  - CONFCLOUD-73843, archive spaces created by a deactivated user: 37 votes, Gathering Interest, created 2022. https://jira.atlassian.com/browse/CONFCLOUD-73843 [full] curl REST.
- **What people do today.** Manual audit, scripts, Premium bulk actions, vendor apps (Page Owner Manager, Reports+; listings not read).
- **Why it is interesting.** It is a people-plus-content problem: "what did this person own, and what depends on it" spans Jira filters, issues, automation rules and Confluence pages. That is closer to a Teamwork Graph story than most items here. Not among the four candidates.

## 3. Knowledge quality and Rovo (cuts across all team types)

### 3.1 Stale Confluence pages, now amplified by Rovo

- **Who.** Knowledge owners, Confluence admins, and every Rovo user downstream.
- **Moment it bites.** A person or a Rovo agent answers from an outdated page and nobody notices.
- **Evidence.**
  - CONFCLOUD-1675, "Add review mechanism for pages": 52 votes, 40 watchers, Gathering Interest, created **2004-08-13**. "Once documentation has been entered on the wiki, it often gradually becomes more and more obsolete over time." https://jira.atlassian.com/browse/CONFCLOUD-1675 [full] WebFetch.
  - CONFCLOUD-9699, page expiration dates with admin notification: 68 votes, Gathering Interest, created 2007-10-12. https://jira.atlassian.com/browse/CONFCLOUD-9699 [full] WebFetch.
  - A thread asking for a built-in stale-page lifecycle. The useful part is the disagreement about the signal: a reply notes that excluding viewed pages means "people may be looking at incorrect, outdated information"; the asker answers that last-modified is also wrong because a stable page "may simply not need to be modified that often". https://community.atlassian.com/forums/Confluence-questions/Automated-stale-page-review-workflow-for-Confluence/qaq-p/3204360 [abstract, first ~3000 characters read] curl, date unverified.
  - Rovo and conflicting pages: a reply states Rovo "can't automatically identify official sources of truth" and "won't reliably pick the correct version or flag contradictions". This is a community member's statement, not Atlassian documentation. https://community.atlassian.com/forums/Rovo-questions/How-does-Rovo-handle-conflicting-or-incomplete-information/qaa-p/3268873 [abstract, first ~2500 characters read] curl, date unverified.
  - A partner reports that data cleanliness is a "trust blocker" for customers' Rovo adoption. Only the question was used; the long reply reads like generated text and was not relied on. https://community.atlassian.com/forums/Jira-questions/Rovo-Trust-Blockers-Data-Cleanliness-amp-Historical-Data-Has/qaq-p/3229890 [abstract, first ~3500 characters read] curl, date unverified.
  - A discussion on whether to archive old pages now that Rovo reads everything. First reply: not archiving "is problematic"; Rovo "often pays attention to the wrong things". https://community.atlassian.com/forums/Atlassian-AI-Rovo-discussions/Do-you-archive-delete-old-Confluence-pages-or-keep-everything/m-p/3257302 [abstract, first ~1900 characters read] curl, date unverified.
- **What people do today.** Automation rules on inactive pages; page-properties fields for owner and review date; archiving; restricting agents to vetted spaces; apps such as Better Content Archiving (vendor claims 10+ years), Stale Content Auditor, and FreshPage (Forge, 2 installs, v4.10.0 dated 2026-07-30). https://marketplace.atlassian.com/apps/1059183334/freshpage-trusted-knowledge-for-confluence [abstract] WebFetch.
- **The unserved part.** Every existing answer uses age or views as the staleness signal, and the thread above shows users know both are wrong. No source found uses **Jira activity as the signal**: a page is suspect when the issues linked to it have changed, shipped or been reversed since its last edit. That is a connected-context signal, it needs no LLM, and it is checkable in a demo. Spec Watch (section 2.1) is the nearest thing and proves a vendor already saw it, so the wedge is narrow.

## 4. Business teams (marketing, sales, HR, finance, support, legal)

### 4.1 Support: repeat requests and lost resolutions (JSM)

- **Who.** Service desk agents and the admins of internal service desks (IT, HR, facilities).
- **Moment it bites.** A request arrives that was already solved well last quarter, and the agent on shift does not know.
- **Evidence.**
  - An internal service desk admin: "often there are duplicate tickets for issues that have already been addressed and successfully resolved, sometimes with excellent solutions." They built a Confluence help page and still get repeats. "Our Service Desk agents often share well-handled tickets internally for reference." Marketplace apps are not allowed in their environment. The accepted answer: keep writing knowledge base articles. https://community.atlassian.com/forums/Jira-Service-Management/Offering-Closed-Jira-Service-Desk-Tickets-as-a-Knowledge/qaq-p/2828299 [abstract, first ~3000 characters read] curl, markup date 2024-10-02.
  - "If a new ticket is raised, and the service agent is unaware of a similar issue in the past, is it possible that Jira automatically brings up a similar issue?" The single answer addresses customer-side article suggestions, not the agent's question. https://community.atlassian.com/forums/Jira-Service-Management/Does-JSM-present-similar-past-tickets-or-KBs-automatically/qaq-p/2566031 [full] curl, markup date 2023-12-25.
  - JSDCLOUD-4685, "Merge issue feature needed": **1235 votes**, 468 watchers, 205 comments, created 2017, Future Consideration. "We often get multiple requests for the same thing." A December 2026 comment: "this is based funtionality that all Atlassian competitors offer out of the box." https://jira.atlassian.com/browse/JSDCLOUD-4685 [full for description and last two comments] curl REST.
  - ROVO-711, let Rovo agents on the JSM portal retrieve past tickets (today "limited to Knowledge Base articles"): 23 votes, Gathering Interest, created 2026-04-01. https://jira.atlassian.com/browse/ROVO-711 [full] WebFetch.
  - JSDCLOUD-8369, approval reminder notifications: 297 votes, created 2018, Gathering Interest. JAC REST [abstract, summary line] curl.
- **What people do today.** The Similar requests panel, AI draft replies and the Rovo Service Request Helper (all built in; see https://support.atlassian.com/rovo/docs/work-with-service-request-helper/ [abstract] WebSearch); linking instead of merging; pasting ticket links in chat; writing KB articles by hand.
- **The unserved part.** Turning a well-resolved ticket into a reusable, de-identified article is still manual, and the confidentiality constraint (customers cannot see each other's tickets) is why. The highest-voted item in this whole file that relates to context is here (merge, 1235 votes), but merge is a plain feature with paid apps already.

### 4.2 HR, marketing, legal, finance: weak evidence

- HR onboarding: results were almost entirely vendor and Atlassian how-to articles. One vendor article says teams track onboarding in "spreadsheets or Confluence pages" that take effort to keep current. https://community.atlassian.com/forums/App-Central-articles/Standardize-Onboarding-and-Offboarding-with-Checklists-in-Jira/ba-p/3098606 [abstract] WebSearch. An "82% retention" figure in another vendor article has no cited source and must not be reused.
- Marketing and legal approvals: Atlassian documents approvals as a plan-gated feature. https://support.atlassian.com/jira-software-cloud/docs/what-are-approvals/ [abstract] WebSearch. No independent pain thread was found.
- Legal and finance intake: a targeted search found no Community thread describing the problem. **Unverified** that a documented, unserved pain exists here.
- **Assessment.** For business teams outside support, this recon found no first-hand, non-vendor evidence. An idea in the Business Teams category would need the team to do its own user interviews; it cannot lean on public sources.

## 5. Specialized industries

### 5.1 Medical devices and other regulated work (ISO 13485, 21 CFR Part 11/820)

- **Who.** QA/RA managers and Jira admins at device makers.
- **Moment it bites.** Audit preparation, and every document approval.
- **Evidence.**
  - CONFCLOUD-58288, "Document control & record management as per ISO 13485": 6 votes, Gathering Interest, created 2017-11-17. The reporter, an admin at a device manufacturer, lists needs: routed review, accept/reject with signature, version retrieval, publish notification, access control. https://jira.atlassian.com/browse/CONFCLOUD-58288 [full] curl REST.
  - CONFCLOUD-17148, electronic signatures on pages: 29 votes, closed Won't Do. JAC REST [abstract, summary line] curl.
  - A 2019 thread asks for documentation to validate Confluence as a QMS. An Atlassian support reply says this is "not something that Atlassian can assist with" and points to add-ons. A customer adds that "test cases or at least guidelines" would make it "less work for companies". https://community.atlassian.com/forums/Confluence-questions/Validation/qaa-p/1171036 [abstract, first ~2300 characters read] curl, markup date 2019-07-31.
  - A 2020 thread from someone building a QMS asks whether anyone runs complaint management (evaluation, risk, tracing to requirements, escalation to CAPA) in Jira; answers are a vendor plug and "sure, it can be configured". https://community.atlassian.com/forums/Jira-questions/Does-anyone-use-JIRA-for-medical-device-Complaint-Management/qaq-p/1274909 [abstract, first ~2500 characters read] curl, markup date 2020-01-17.
  - An open letter argues that requirements traceability is a missing native capability and cites the 2009 ticket in section 1. The Marketplace install counts it quotes were not checked. https://community.atlassian.com/forums/Atlassian-Platform-questions/Traceability-for-Atlassian-The-Missing-AI-Enabler-Open-Letter/qaq-p/3036514 [abstract, first ~3500 characters read] curl, markup date 2025-06-03.
- **What people do today.** Comala workflows, SoftComply, Ketryx, Requirement Yogi, Xray and similar paid apps; spreadsheets for traceability matrices; paper.
- **Assessment.** The need is real and durable, and well served by established paid vendors. A student team has no domain credibility and cannot validate against a standard in 8 days. A judge from the industry would see through a superficial version. Poor fit.

### 5.2 Manufacturing

- **Evidence.**
  - A factory poster describes SOP approval today: print it, "run around the factory and find the Manager", scan it, train in a classroom on paper, record results in a skill matrix. "A LOT of time is wasted", and an absent manager before an audit "means trouble". https://community.atlassian.com/forums/Confluence-questions/Can-confluence-Jira-be-used-for-SOP-management/qaq-p/856469 [abstract, first ~2300 characters read] curl, markup date 2018-07-31.
  - A 2025 thread: a change form in Excel must be signed by the Manufacturing, Engineering and Quality managers in any order. The answer says this is easy with JSM approvals. https://community.atlassian.com/forums/Jira-questions/How-do-you-implement-Change-Management-document-approval-system/qaq-p/3044297 [abstract, first ~2300 characters read] curl, markup date 2025-06-13.
  - A 2021 thread wants engineering change orders with document version control, where approval of a change issues new document versions and notifies engineering, operations and manufacturing. No solution was given. https://community.atlassian.com/t5/Jira-questions/ECO-Management-in-Jira/qaq-p/1844107 [full] curl, markup date 2021-10-25.
- **The unserved part.** The ECO thread is the same shape as section 2.1 in another domain: an approved change must reach every document and person that depends on it. The simple approval part is already solved by JSM.

### 5.3 Automotive (ASPICE, ISO 26262)

- Only vendor pages and Marketplace listings were found (ArtUp Trace, Links Explorer, Ketryx). A search snippet quotes a customer asking whether Atlassian is "even a choice for satisfying ASPICE requirements"; the thread was not read. https://community.atlassian.com/forums/discussion/comment/1035233 [abstract] WebSearch. **Unverified** as a documented, unserved pain.

### 5.4 Education

- **Evidence.**
  - A computer science professor with "65 students spread over 18 scrum teams" asks for the cheapest way to let students use boards. The answer: every student must be a licensed user; request a classroom licence. The question is about licensing, not supervision. https://community.atlassian.com/t5/Atlassian-Account-questions/What-can-I-do-if-I-have-students-I-want-to-see-a-project-and/qaq-p/2472257 [full] curl, markup date 2023-09-08.
  - An Atlassian staff member asks the Higher Education group whether universities give each team a Jira board and Confluence space and what they would improve. **Zero comments.** https://community.atlassian.com/forums/Higher-Education-discussions/Would-you-be-interested-in-using-Atlassian-tools-for-your/td-p/2700847 [full] curl, date unverified.
  - A textbook author looks for instructors who use Jira in project management courses. **Zero comments.** https://community.atlassian.com/forums/New-to-Jira-discussions/Using-Jira-for-university-courses-in-project-management/td-p/1447574 [full] curl, date unverified.
  - Related, not education-specific: JRACLOUD-61588, multiple assignees on one issue, 76 votes, open since 2016. JAC REST [abstract, summary line] curl. One assignee per issue is a structural reason why Jira under-reports shared contribution.
- **Assessment for candidate 3 (capstone supervision evidence).** In Atlassian's own channels there is no documented demand from faculty for contribution evidence. The one concrete faculty post is about cost. Two outreach posts drew no replies. The problem may be real (the team lives it), but the evidence would have to come from outside Atlassian sources: education research on free-riding in group projects, or interviews with the team's own faculty. As it stands the ground-truth check in `_context.md` fails on part (a). There is also a rules risk: contribution evidence about named students is personal data, so the demo must use synthetic teams.

## 6. Unsourced claims to avoid

- A Community article proposing "Flow Memory" quotes "43% of time in stand-up spent catching people up on context", "2.4x more likely to miss deadlines" and "67% of PMs". No source is given for any of them. Do not cite. The article is useful only as one practitioner's wish that Jira would connect a ticket to the reasons behind it. https://community.atlassian.com/forums/Jira-articles/The-one-Jira-feature-that-should-have-existed-years-ago-and-it/ba-p/3258702 [abstract, first ~3000 characters read] curl.
- "One outdated page can influence hundreds of conversations" (vendor article, search snippet only): vendor rhetoric, not a measurement.
- A SoftComply case study claims audit times fell 30%: no method stated (search snippet only).

## 7. Summary table

| # | Pain point | Who | Best evidence | Strength | Already served by |
|---|---|---|---|---|---|
| 2.1 | Linked spec page changes after work starts | Developers, testers | JRACLOUD-81075 (121 votes); 4 Q&A threads 2019-2024; direct tickets closed with 1-3 votes | Recurring, low volume | Watch both; Spec Watch (reverse direction); ArtUp Trace (Jira only) |
| 2.2 | Cannot tell why a page changed | Any reader of shared specs | CONFCLOUD-6373 (563), CONFCLOUD-5884 (167), open since 2006 | Strong | Nothing native |
| 2.3 | Decisions buried in comments | Delivery leads, architects | Practitioner thread; accepted answer confirming no Jira-to-Confluence sync | Qualitative; JAC votes about 10 | Decision macro; Simple Decision Log (5 installs) |
| 2.4 | Release go/no-go | Release managers | JRACLOUD-92893 (184), In Progress | Medium, closing | Native approvals in progress; Release Readiness for Jira |
| 2.5 | Duplicate issues | Reporters, triagers | JRACLOUD-1633 (167), open since 2003 | Medium | AI similar-items; several apps |
| 2.7 | Orphaned work when people leave | Admins, inheritors | 3 threads; CONFCLOUD-73843 (37) | Qualitative | Premium bulk actions; owner apps |
| 3.1 | Stale pages misleading Rovo | Knowledge owners, all Rovo users | CONFCLOUD-9699 (68), CONFCLOUD-1675 (52, since 2004); Rovo threads | Medium, growing | Automation; archiving apps; FreshPage |
| 4.1 | Repeat requests, lost resolutions | Service desk agents | JSDCLOUD-4685 (1235); 2 threads; ROVO-711 (23) | Strong | Similar requests; Service Request Helper; merge apps |
| 5.1 | Regulated document control, traceability | QA/RA managers | CONFCLOUD-58288 (6); validation thread | Real, niche | Comala, SoftComply, Ketryx, others |
| 5.2 | Engineering change reaching dependent documents | Manufacturing engineers | ECO thread, unanswered | Thin | JSM approvals (partly) |
| 5.4 | Supervising student teams | Faculty | Licensing question only; two posts with no replies | Not evidenced | Nothing specific |

## 8. Open problems

1. **Section-level meaning of a page change for the people who depend on it.** Two long-open, well-voted Confluence tickets (563 and 167 votes) plus the recurring linked-issue threads point at the same gap. No source shows a tool that pins the version an issue relied on and reports the changed sections to the affected assignees.
2. **Staleness judged by linked work, not by age.** Users themselves say last-modified and last-viewed are both wrong signals. No source found uses Jira activity on linked issues to decide that a page is suspect. Rovo raises the cost of getting this wrong.
3. **Decisions made in Jira never reach the decision record.** Confirmed by an accepted Community answer. Capturing them is feasible; detecting contradictions is undemonstrated and likely needs an LLM.
4. **Reusing a good resolution without breaching ticket confidentiality** in JSM. Documented, but partly overlapped by built-in Rovo features.
5. **Knowing what a departing person owned and what depends on it** across Jira and Confluence. Documented by admins as manual and painful; a natural Teamwork Graph use, not yet one of the candidates.
6. **Evidence gap for the education idea.** No Atlassian-channel evidence of faculty demand was found. It needs external evidence or first-hand interviews before it can pass the ground-truth check.
7. **Evidence gap for business teams other than support.** Only vendor content was found for HR, marketing, legal and finance.
8. **Not verified in this task.** Whether the Forge events and APIs needed for problems 1 and 2 exist (page-updated triggers, version and body diff access, remote-link lookup, given the reported unreliability of `issuesWithRemoteLinksByGlobalId`). That belongs to the Forge feasibility task. Also not verified: Marketplace install counts beyond the listings summarised here, the content of threads marked [abstract], and thread dates marked unverified.
