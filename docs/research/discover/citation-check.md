# Citation check

Run on 2026-12-14 for the final discovery deliverables. Every URL below was requested in this step. Nothing here was tested on a live Atlassian site.

## How the check was done

- **Tool `curl`**: downloaded the page, then searched the raw page text for the passage that supports the claim. This is the main tool used, because `WebFetch` returns a model-written digest and Devpost returns HTTP 403 to it.
- **Tool `jira REST`**: `curl` against the public tracker API (`jira.atlassian.com/rest/api/2/issue/<KEY>`), which returns the exact vote count, status and comments.
- **Tool `WebSearch`**: one query, used only for a last novelty search.
- **[full]** in this file means: the whole page text was retrieved and the passage supporting the claim was read in that text. It does not mean every line of the page was read.
- **[abstract]** means: only a summary, a title, or a search snippet was seen.
- **Carried, not re-opened** means: an earlier agent cited it and I did not open it. These are kept out of the pitch text in `ideas-ranked.md` unless marked.

Result: 64 pages and 10 tracker tickets were requested. All pages loaded; one showed only a sign-in wall. 9 claims from earlier steps had to be corrected (section 1). About 40 further references from earlier steps were not re-opened and are listed by group in section 4.

## 1. Corrections (claims that changed because of this check)

| # | Earlier claim | What the source shows | Action |
|---|---|---|---|
| C1 | Thread 3268057: "accepted answer says there is no single button" | The accepted answer recommends a "Time in Status" report from a Marketplace vendor. The thread has 16 answers. The phrase "no single button" was not found in the text retrieved. | Claim removed. Use only the question text. |
| C2 | Thread 2625237: "answered 'watch both'" | One answer, which links to the Confluence email-notification help page and to another thread. | Reworded to "the only reply points to Confluence page notifications". |
| C3 | "Four Community threads 2019 to 2024" ask for this | Only one of the four (2625237) was opened in this step. | Reworded to "one thread read directly; three more reported by recon, not re-opened". |
| C4 | JRACLOUD-81075 October 2025 comment "could not be seen, do not quote" (ground-truth critic) | The comment exists, dated 2025-10-16: the workaround function "started returning inconsistent results" and "only finds linked issues 3 out of 10 times". | Claim restored, [full, jira REST]. |
| C5 | Event delay "up to 3 minutes" cited to `/platform/forge/events/` | The sentence is on the trigger module page, not the events page. | URL corrected to the trigger module page. |
| C6 | ECO thread 1844107 "unanswered" | It has 8 replies and an accepted answer, which asks the poster to explain the acronyms. No solution is given in the text retrieved. | Reworded to "no solution offered in the replies read". |
| C7 | Independent review: community thread 67966 reports that old page versions return an empty body | The thread (March 2023) is about a missing `body-format` parameter; the accepted answer fixes it. It says nothing about old versions. | That thread is no longer cited as evidence for the spike-B risk. The risk stays open because nobody has tested `version=N` together with `body-format`. |
| C8 | Requirement Yogi "needs its own macro" | The listing text retrieved does not contain the word "macro". It says "Write requirements in Confluence and refer to them natively in Jira" and "link a specific version to your Jira issue". 1,033 installs. | Reworded to "requirements are Requirement Yogi objects defined in Confluence". The macro detail is unverified. |
| C9 | Release Gate for Jira: "seven fixed rules on Jira issue data" | The listing describes "A Rovo agent that tells you if a Jira release can go live" with GO, GO WITH RISKS or NO-GO. The count of seven rules was not seen in the text retrieved. | Reworded; "seven" dropped. |

## 2. Confirmed sources

### Hackathon rules and past winners

| Source | Claim confirmed | Mark, tool |
|---|---|---|
| https://codegeist2026.devpost.com/rules | "The same Submission can win up to one Grand Prize and one Bonus Prize." Video "should be less than five (5) minutes"; judges need not watch beyond five minutes; public on YouTube. Must install "in a judge's test environment via an installation link". Submission period ends Tuesday 22 December 2026, 12:00 pm Pacific. Judging period 5 January to 3 February 2027. Winners announced on or around 15 February 2027. Multiple submissions allowed only if "unique and substantially different". Eligibility: individuals at least the age of majority where they live, teams of such individuals, organisations; a list of excluded countries and regions is given. Open-source components allowed under their licences. | [full] curl |
| https://codegeist2026.devpost.com/project-gallery | Gallery is not published ("The hackathon managers haven't published this gallery yet"). The page shows 10,216 registered participants. | [full] curl |
| https://www.atlassian.com/blog/developer/meet-the-winners-of-codegeist-2025-atlassian-williams-racing-edition | 2025 podium: Software Teams 1st Secure Notes for Jira, 2nd Sherlock Sync; Business Teams 1st Frank.; Specialized Industries 1st FleetOps, 3rd Compliant Workflows for Jira. Immutable Ledger for Jira listed under the Runs on Atlassian bonus. No judge reasoning is given. | [full] curl |
| https://www.atlassian.com/blog/developer/codegeist-2024-winners | 2024: Compass Whiteboard first place in its category and a Runs on Atlassian winner. | [full] curl |

Not confirmed here: the full 2025 placings table (2nd and 3rd places other than those named above), the "5 of 6 Rovo bonus winners were podium apps" count, and the Devpost write-ups of individual winners. Those are carried from `recon/past-winners.md` and `recon/bonus-track-winners.md`.

### Forge platform documentation

| Source | Claim confirmed | Mark, tool |
|---|---|---|
| https://developer.atlassian.com/platform/forge/events-reference/confluence/ | `avi:confluence:updated:page` exists. Payload has a `content` object with `version`. Required scope `read:confluence-content.summary`. Payload has a `selfGenerated` boolean ("Whether the event was triggered by the app receiving it"). | [full] curl |
| https://developer.atlassian.com/platform/forge/manifest-reference/modules/trigger/ | "Events for trigger modules may take up to 3 minutes to reach your app". Filter `ignoreSelf` exists and is optional, so self-generated events are delivered unless the app filters them (the second half is my inference from the filter being opt-in). | [full] curl |
| https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/ | Get page by id lists query parameters `body-format` and `version` (integer). Scope `read:page:confluence`. Whether the body is returned for an old version is not stated in the text read. | [full] curl |
| https://developer.atlassian.com/platform/forge/limits-kvs-ce/ | Value size 240 KiB; key length 500. | [full] curl |
| https://developer.atlassian.com/platform/forge/manifest-reference/modules/confluence-content-byline-item/ | Module exists; `dynamicProperties` function; `contentPropertyKey` lets title, icon and tooltip come from a content property. No Preview label on the module. | [full] curl |
| https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-issue-context/ | Module exists; `status` (badge, lozenge or icon) and `dynamicProperties`. | [full] curl |
| https://developer.atlassian.com/platform/forge/app-compatibility/ | One app can be compatible with Jira and Confluence: one required, the other optional, connected after install, shared installation ID, single site. "They can only be listed on Marketplace as paid apps; free listings are not supported. Only Jira and Confluence are supported." The page does not say whether events from the optional product are delivered. | [full] curl |
| https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-remote-links/ | `GET /rest/api/3/issue/{issueIdOrKey}/remotelink`; scope `read:jira-work`. | [full] curl |
| https://developer.atlassian.com/platform/forge/events-reference/jira/ | `avi:jira:commented:issue` is sent when a comment is created or edited (scope `read:jira-work`). Restricted comments are delivered only with an extra scope (`read:restricted-comment:jira`), and then carry `comment.visibility`. `avi:jira:updated:issue` carries a changelog. `avi:jira:released:version` exists. No JSM public/internal flag is described. | [full] curl |
| https://developer.atlassian.com/platform/forge/events-reference/jira-service-management/ | Only request-type and similar `avi:jsm-entity:*` events were found; the word "approval" does not occur. | [full] curl |
| https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-workflow-validator/ | Title "Jira workflow validator (preview)"; `projectTypes: ['company-managed', 'team-managed']`; create and edit for lambda validators "only supported via new workflow editor". No timeout stated. | [full] curl |
| https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/ | Preview. At most 50 action keys. "External MCP exposure is disabled by default"; a site or org admin enables it per installation. "Starting January 5, 2027, apps that define a rovo:mcp module must also define app.rovo metadata" or future deployments may be blocked. | [full] curl |
| https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/ | `actionVerb` values; "Agents triggered by automation rules will not invoke actions with actionVerb CREATE, UPDATE, DELETE, and TRIGGER". Inputs are extracted by the model and are "subject to hallucination"; read `accountId` from context. | [full] curl |
| https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-skill/ | "Rovo Skill (Preview)". | [full] curl |
| https://developer.atlassian.com/platform/forge/forge-platform-pricing/ | Rovo usage is billed separately, at the customer organisation level; partners do not pay for it. | [full] curl |
| https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/ | `forge site provision` gives a demo site with "enterprise editions of Jira, Confluence, Jira Service Management, and Rovo". The site has an expiry date. | [full] curl. New in this step. |
| https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/requestTeamworkGraph/ | Marked as a Forge preview feature. The "as user only", scope and persisted-query details were not re-read line by line. | [full] for Preview status; other details carried |
| https://developer.atlassian.com/cloud/confluence/advanced-searching-using-cql/ | Exact phrase search example `text ~ "\"advanced search\""`. | [full] curl |

### Problem evidence (tickets and threads)

| Source | Claim confirmed | Mark, tool |
|---|---|---|
| https://jira.atlassian.com/browse/JRACLOUD-81075 | "The ability to get the list of issues linked to specific confluence pages via JQL", 121 votes, Gathering Interest, created 2023-05-12. Comment of 2025-10-16 as in C4. | [full] jira REST |
| https://community.atlassian.com/t5/Jira-questions/Jira-notification-if-confluence-page-was-changed/qaq-p/2625237 | Question of 2024-02-29: requirements in Jira link to Confluence pages; asks for a way to notify the person working on the issue when the linked page is modified. One reply. | [full] curl |
| https://jira.atlassian.com/browse/JRASERVER-71219 | "Allow Jira Ticket to Watch a Linked Confluence Page", 1 vote, Closed, Low Engagement. | [full] jira REST |
| https://jira.atlassian.com/browse/JRACLOUD-98238 | Editing a linked page updates the issue's "Updated" timestamp; 2 votes, Long Term Backlog. | [full] jira REST |
| https://jira.atlassian.com/browse/JRACLOUD-37505 | 89 votes, Gathering Interest. | [full] jira REST |
| https://jira.atlassian.com/browse/JSDCLOUD-13797 | Customer subscription to knowledge-base article updates, 8 votes, Gathering Interest, created 2024-03-18. | [full] jira REST |
| https://support.atlassian.com/jira-service-management-cloud/docs/share-knowledge-base-articles-with-customers-in-a-request/ | "Share as comment ... will add a link to the respective article in the comment field." A knowledge-base space must be linked to the service space. | [full] curl |
| https://community.atlassian.com/forums/Jira-questions/How-do-you-prepare-change-management-evidence-from-Jira-for/qaq-p/3268057 | Question of 2026-07-28: auditors ask for "the full history for these 20 changes"; "manually collecting screenshots and CSV exports"; "It takes days and feels error-prone". 16 answers. See C1. | [full] for the question, curl |
| https://jira.atlassian.com/browse/JRACLOUD-87149 | "See date and time of approval of releases", 75 votes, In Progress. | [full] jira REST |
| https://jira.atlassian.com/browse/JRACLOUD-92893 | "Add a approvals feature for when releasing versions", 184 votes, In Progress. | [full] jira REST |
| https://community.atlassian.com/t5/Jira-Service-Management/Can-Jira-select-a-random-sample-of-issues-for-QA/qaq-p/1419911 | 2020 question; accepted answer suggests Automation with a random function. 18 answers. | [full] for question and accepted answer, curl |
| https://community.atlassian.com/forums/Jira-questions/Documenting-executing-and-tracking-SOPs/qaq-p/2492448 | 2023-09-29; 16 IT processes as SOPs; asks how to "prove that the workflow version matched the document version at the time of execution"; "There are no accepted answers yet". | [full] curl |
| https://jira.atlassian.com/browse/CONFCLOUD-58288 | 6 votes, Gathering Interest. | [full] jira REST |
| https://jira.atlassian.com/browse/CONFCLOUD-83967 | Rovo version-history "summarize change" not working accurately; 1 vote, created 2026-03-12. | [full] jira REST |
| https://jira.atlassian.com/browse/JSDCLOUD-8369 | Approval reminder notification, 297 votes. | [full] jira REST |
| https://community.atlassian.com/t5/Atlassian-Account-questions/What-can-I-do-if-I-have-students-I-want-to-see-a-project-and/qaq-p/2472257 | Professor, 65 students, 18 scrum teams; the question is about the most cost-effective access. | [full] curl |
| https://community.atlassian.com/forums/Confluence-questions/How-to-use-Rovo-to-check-for-duplicate-text-on-confluence-sites/qaa-p/3165722 | About finding the same component ID on several pages; not about stale copies after an edit. | [full] curl |
| https://arxiv.org/abs/2410.12114 | Title "A Software Engineering Capstone Course Facilitated By GitHub Templates". | [abstract] curl |

### Existing apps, built-in features and this year's field

| Source | Claim confirmed | Mark, tool |
|---|---|---|
| https://marketplace.atlassian.com/apps/1056029412/requirement-drift-guard-field-change-tracking-for-jira | Baseline frozen on first transition to In Progress; before/after diffs; acknowledge. "Currently watched fields: Summary, Description, Priority". The word "Confluence" does not occur. Free, 1 install, v2.7.0 of 4 Sep 2026. | [full] curl |
| https://marketplace.atlassian.com/apps/1214094/requirement-yogi-requirements-management-for-jira | See C8. 1,033 installs. | [full] curl |
| https://docs.requirementyogi.com/cloud/suspects | Suspect flag is set on requirements; "Linking/unlinking Jira issues does not trigger suspects". Whether a linked Jira issue is flagged when a requirement changes is not stated. | [full] curl |
| https://community.atlassian.com/forums/Confluence-questions/Requirements-Yogi-Suspect-Property/qaq-p/2350065 | May 2023 vendor reply: automatic suspect on a parent change was not available "yet". Dated; current behaviour unknown. | [full] for question and accepted answer, curl |
| https://marketplace.atlassian.com/apps/1050890225/tracestitch-requirements-and-traceability-for-jira | "When a requirement's text changes, every linked work item is flagged until someone reviews the change." Requirements are Jira work item types. Baselines. Paid, v2.1.0 of 23 Oct 2026. | [full] curl |
| https://marketplace.atlassian.com/apps/1632122965/spec-watch-for-jira-and-confluence | "When a watched Jira field changes after a linked Confluence page was last edited, Spec Watch flags that page." Paid, v4.3.0 of 24 Nov 2026. | [full] curl |
| https://marketplace.atlassian.com/apps/2245805503/linked-docs-review | Jira status, fix version or due-date change marks the page "Review needed" and "lists the stale lines that still state the old value"; "Each review keeps the page version". 2 installs, v2.6.0 of 10 Dec 2026. | [full] curl |
| https://marketplace.atlassian.com/apps/587003798/historypro | Links page versions to Jira tickets; baseline "automatically determined based on your Jira issue status". 1 install. | [full] curl |
| https://marketplace.atlassian.com/apps/162934767/doc-drift-for-confluence | Flags pages made stale by a merged pull request. | [full] curl |
| https://support.atlassian.com/confluence-cloud/docs/summarize-changes-with-atlassian-intelligence/ | Rovo summarises "changes since your last visit to a page"; excludes macros, images and links. | [full] curl |
| https://support.atlassian.com/cloud-automation/docs/triggers-in-confluence-automation | A "Page edited" automation trigger exists. | [full] curl |
| https://github.com/maomuxz/specguard-mcp | README: "Built for Atlassian Codegeist 2026"; `rovo:mcp`, `rovo:skill`, Rovo agent, a Jira "Drift Radar"; `audit-spec-drift` scores a local diff against Jira acceptance criteria and linked Confluence constraints. 3 commits. The README text read does not mention pinned page versions. Whether it was submitted is unknown. | [full] for README, curl |
| https://devpost.com/software/bugsieve | Codegeist 2026 entry using the Teamwork Graph; "new items can take up to an hour to reach the graph". | [full] curl |
| https://devpost.com/software/deciorva | Codegeist 2026, Business Teams, primary bonus Atlassian MCP. | [full] for the header and first part, curl |
| https://devpost.com/software/already-decided | Codegeist 2026 entry: captures `DECISION:` lines in Jira and Confluence and flags new issues that would reopen them. | [full] for the description, curl |
| https://devpost.com/software/change-history-export-for-jira | Codegeist 2026 entry: "Ask Rovo who changed what, and when", with evidence from Jira change history; also Confluence page history. The word "sample" does not occur. | [full] curl. Closes an open item for I6. |
| https://devpost.com/software/graph-goose-your-teamwork-graph-mapped-to-the-real-world | Exists; uses JQL filter generation. The "upcoming APIs" wording was not re-read. | [full] for existence, curl |
| https://marketplace.atlassian.com/apps/489420263/issue-history-export-excel-csv-for-jira | Exports field-change rows by space, filter or JQL and date range. No sampling mentioned. | [full] curl |
| https://marketplace.atlassian.com/apps/2127001506/auditforge | "AI audit narratives for ISO 27001 and SOC 2, from your Jira tickets"; user selects supporting tickets. 1 install. | [full] curl |
| https://marketplace.atlassian.com/apps/3043476428/change-decision-evidence-for-jira-service-management | Compares change details with values at the latest final approval. No mention of Confluence. | [full] curl |
| https://marketplace.atlassian.com/apps/4197217154/sphior-ledger-for-jira-config-audit-log-change-history | Configuration audit log with an exportable pack "mapped to SOC 2, ISO 27001, J-SOX, HIPAA, NIST CSF and PCI DSS". It is about Jira configuration, not change tickets. | [full] curl |
| https://marketplace.atlassian.com/apps/4022442378/sop-checklists-compliance-audit | "Your procedures live in Confluence or a PDF; the work happens in Jira." Runs procedures as controls inside the issue. 1 install. No mention of page versions found. | [full] curl |
| https://marketplace.atlassian.com/apps/2098465123/release-gate-for-jira | See C9. | [full] curl |
| https://marketplace.atlassian.com/apps/2207519188/release-readiness-for-jira | Criteria are JQL rules with thresholds; test evidence; locked decision record. | [full] curl |
| https://marketplace.atlassian.com/apps/3279603535 | Content Coherence for Confluence: finds contradicting, stale and duplicate pages. 4 installs. | [full] curl |
| https://marketplace.atlassian.com/apps/1231783/find-and-replace-for-confluence | Find and replace across spaces with preview. 130 installs. | [full] curl |
| https://marketplace.atlassian.com/apps/3918059695/team-contribution-for-jira | Worklog based. 8 installs. | [full] curl |
| https://community.developer.atlassian.com/t/rovo-agents-chat-not-appearing-on-new-cloud-developer-bundle-site-cant-test-forge-rovo-agent-rovo-mcp-app-for-codegeist/104157 | 23 Nov 2026. Reply: "The Cloud developer site does not include Rovo. We recommend using a demo site instead". | [full] curl |
| https://community.developer.atlassian.com/t/reading-the-teamwork-graph-api-from-a-forge-rovo-agent-the-failures-that-return-http-200-or-an-empty-list/103629 | 2 Nov 2026 write-up of Teamwork Graph reads that fail with HTTP 200 or an empty list. Opening paragraph read; the individual failure modes are carried from recon. | [full] for the opening, curl |

## 3. Could not be read

| Source | Problem | Action |
|---|---|---|
| https://support.zendesk.com/hc/en-us/articles/4408833088282 | Returned a sign-in page. | Removed from the deliverables. The "Zendesk flagged-article flow" comparison is not used. |

## 4. Carried from earlier steps, not re-opened here

These appear only in `ideas-all.md`, or are marked "carried" where used. Do not put them in the Devpost text without opening them.

- Atlassian blog on the Rovo MCP server being generally available; the Rovo Dev product page.
- Marketplace listings: ArtUp Trace, Requira, Auditable Document Control, Greenlight, Page Change Comments, Just History Blame, Offboarding Map, Similar Content Finder, Supersede, Lock Fields After Approval, the read-confirmation apps.
- Devpost pages: Passport Ready, 72 Hours, Agentic Work Manager, Immutable Ledger for Jira, the nine 2025 podium write-ups.
- LobeHub listing for SpecGuard MCP; the vendor blog comparing Jira and Confluence MCP servers.
- Requirement Yogi Cloud February 2026 release note on a 200 kB event size limit.
- The IT audit sampling guide and the Atlassian "Randomly Selecting N Work Items" article cited by the independent review.
- Zendesk and ServiceNow community posts about article-update notifications.
- Teamwork Graph object-type and query documentation pages.
- Jira REST changelog endpoint and JSM approvals endpoint.
- Community threads 2566031, 2682928, 2828374, 856469, 1694082, 3106288, 1425424, 2366871.
- Tracker tickets CONFSERVER-59988, JRACLOUD-19108, ROVO-730, JRACLOUD-77448.

## 5. What this check does not cover

- A listing or README that does not mention a feature is weak evidence that the feature is absent. No app was installed.
- Vote counts and install counts are a snapshot from 2026-12-14.
- The 2026 project gallery is unpublished, so this year's field was seen only through individual pages that a search engine or an earlier agent happened to find.
- No statement about what any standard or auditor requires was checked. None is made in the deliverables.
