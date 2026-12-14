# Past Codegeist winners: what judges have rewarded

Recon for Codegeist 2026 idea selection. All sources accessed 2026-12-14.

Source marks: **[full]** = page text read in full (or the full story section of a Devpost page); **[abstract]** = only a summary, snippet or model-generated digest of the page was seen. Tool names: `WebSearch`, `WebFetch` (returns a model-written digest of the page, so treated as [abstract] unless stated), `agent-reach read` (returns page text; used one call at a time for Devpost, which returns HTTP 403 to WebFetch).

## 0. Limits of this evidence (read first)

- **No judges' comments exist in any source found.** None of the four Atlassian winner posts (2022, 2023, 2024, 2025) gives a per-project reason for winning or a judge quote. Every "why it won" below is my inference from the project's own Devpost write-up and is labelled as inference. Treat the patterns in section 5 as hypotheses supported by a small sample, not as stated judging policy.
- **Winner lists are verified for four editions**: 2022, Unleashed 2023, 2024, 2025. Older posts (2020, 2015, 2012) exist but pre-date Forge-only rules and were not read; they are out of scope.
- **Forge modules are only known where the team listed them.** Devpost "Built With" tags are self-reported and often vague ("forge", "rovo"). Where a module is not named by the team it is marked "not stated".
- **Sample depth**: I read the Devpost story for 9 of 9 podium winners of 2025, 4 of 4 first-place winners of 2024, and 1 of 3 first-place winners of 2023. 2022 projects were not opened individually.
- **The 2026 rubric differs from 2025.** The 2025 Devpost page lists three criteria (Quality of the Idea, Implementation of the Idea, Potential Impact) [full, https://codegeistxawr.devpost.com/, agent-reach read]. The 2026 rubric supplied by the user has five equal criteria and adds **Design (20%)** and **Presentation (20%)**. Past results therefore under-weight polish and video quality relative to what 2026 will reward.

## 1. Codegeist 2025: Atlassian Williams Racing Edition (most recent; same three categories as 2026)

Event facts: ran 27 Oct to 22 Dec 2025, $120,000 in cash, 3,495 registered participants [full, https://codegeistxawr.devpost.com/, agent-reach read]. Number of submissions: unverified.

Winner list source: Atlassian blog, "The checkered flag is out: Announcing the hackathon podium placements" [abstract, https://www.atlassian.com/blog/developer/meet-the-winners-of-codegeist-2025-atlassian-williams-racing-edition, WebFetch], cross-checked against the Devpost project gallery, which shows the same 21 projects with a "Winner" badge [full, https://codegeistxawr.devpost.com/project-gallery, agent-reach read].

### 1.1 Podium winners

| Category | Place | Project | One line | Products | Forge modules / stack (self-reported) | AI use |
|---|---|---|---|---|---|---|
| Software Teams | 1 | Secure Notes for Jira | Share secrets (credentials, tokens, incident details) inside a Jira issue as end-to-end encrypted, burn-after-reading notes, with an admin audit trail | Jira, Rovo | Custom UI (React + Vite); issue panel, modal dialogs, global page; Forge SQL; `@forge/kvs` secret storage; `@forge/realtime`; scheduled trigger every 5 min; Rovo agent; no external services | Rovo agent only reads the audit trail and summarises it. The core is cryptography, not AI |
| Software Teams | 2 | Sherlock Sync | On a Bitbucket merge, regenerate the service's Confluence documentation (context, sequence diagrams) and notify Slack | Bitbucket, Confluence | Web trigger, Forge queue (async events), Forge storage, React UI; external AWS API Gateway + Lambda calling Claude Sonnet 4.5 | LLM is the core |
| Software Teams | 3 | AI Backlog for Jira | Classify backlog items into strategy topics and generate draft sprints respecting capacity and dependencies | Jira, Rovo Chat | Custom UI with Atlaskit; Forge Remote to own backend on DigitalOcean; OpenAI embeddings for clustering plus chat models | LLM is the core |
| Business Teams | 1 | Frank. | HR/people management: each employee is a Jira work item; onboarding docs generated in a Confluence space; employees ask a Rovo agent permission-aware HR questions | Jira, Confluence, Rovo | Custom UI and UI Kit, Forge functions, Rovo agent + Rovo actions, async events, KVS, SQL, custom fields, i18n; Runs on Atlassian | Rovo agent grounded in the app's own data model and Confluence policy pages |
| Business Teams | 2 | Sidekick4All | Two-way sync between Jira issues and Google/Microsoft calendars: focus blocks from issues, worklogs from meetings | Jira | Custom UI (React, Vite), Forge SQL, Jira issue events, entity properties, OAuth 2.0 to Google Calendar and Microsoft Graph | None in the shipped core (Rovo agents listed as "what's next", yet it holds a Best Rovo Apps badge; discrepancy unexplained) |
| Business Teams | 3 | File Field Cloud | Dedicated attachment custom fields for Jira/JSM with file-type, size and required-on-transition rules | Jira, JSM | Forge custom fields, Forge Object Storage (EAP), Jira full page (preview), React | None |
| Specialized Industries | 1 | FleetOps | Fleet incident reporting in JSM: analyse the attached photo, classify the incident, read the licence plate, link or create the vehicle in Assets, add recommendations; Rovo agent answers fleet questions | JSM, Assets, Rovo | UI Kit 2, Forge functions and resolvers, TypeScript, hexagonal architecture, Rovo agent; "ia" and "ocr" tagged, provider not stated | Vision/OCR in the pipeline plus a Rovo agent for analytics |
| Specialized Industries | 2 | YardMaster | Yard logistics: each vehicle is a Jira issue moving gate-in to gate-out, QR codes for scanning, automatic dock/parking allocation, shift reports in Confluence, exceptions in JSM | Jira, Confluence, JSM, Rovo | Forge app with React; Rovo agent; modules not stated | Rovo agent as a query layer only; allocation logic is deterministic |
| Specialized Industries | 3 | Compliant Workflows for Jira | Audit Jira workflows against regulated-industry rules (pharma, medtech), offer guided automated fixes, generate audit-ready reports | Jira | Custom UI (React, Atlaskit) in the Jira admin area | None |

Per-project sources (all agent-reach read, story section):
- Secure Notes [full] https://devpost.com/software/secure-notes-for-jira-coegvb ; team identity and scope also in [abstract, https://www.tempo.io/news/tempo-team-wins-at-codegeist-2025, WebFetch], which says it was the team's own tool, not a Tempo product.
- Sherlock Sync [full] https://devpost.com/software/copycat-la20vz . Caveat: the page title was not captured and no winner badge was visible in the extracted text; the match to "Sherlock Sync" rests on the gallery tagline ("connects code changes to context rich documentation") matching this page's content and on the blog's adjacent link. Treat the URL-to-name mapping as probable, not confirmed.
- AI Backlog [full] https://devpost.com/software/ai-backlog-for-jira
- Frank. [full] https://devpost.com/software/mystery-nt6xau
- Sidekick4All [full] https://devpost.com/software/sidekick4all-time-tracking-and-capacity-management
- File Field Cloud [full] https://devpost.com/software/file-field-cloud
- FleetOps [full] https://devpost.com/software/fleetops-smart-incident-reporting-for-fleet-operations
- YardMaster [full] https://devpost.com/software/test-6y0chd
- Compliant Workflows [full] https://devpost.com/software/compliant-workflows-for-jira

### 1.2 Bonus winners (six each; names from the blog, taglines from the gallery)

- **Best Runs on Atlassian**: Graph Goose (Teamwork Graph entities rendered as interactive 3D models from OBJ files), Asset QR Manager (QR labels linking physical items to Jira Assets), Immutable Ledger for Jira (hash-chained audit trail), Manufacturing 3D visualizer (gallery tagline is literally "Will fill later"), PitStop Comment Manager, File Field Cloud.
- **Best Rovo Apps**: AI Backlog for Jira, FleetOps, Frank., Sidekick4All, Smart Data Generator for Jira, YardMaster.
- **Best apps built using Rovo Dev**: Sync for Confluence (Confluence to Zendesk sync), Risk Manager, EpicStory (epic description to stories), PitstopX, Rovo Autonomous Team Orchestrator, DevOps Commander.

Sources: [abstract, blog URL above, WebFetch]; taglines [full, https://codegeistxawr.devpost.com/project-gallery, agent-reach read]. Bonus-winner project pages were not opened (one attempt on Graph Goose failed with a tool error), so their modules are unverified.

Observation: five of the six Best Rovo Apps winners were also podium winners. Bonus prizes went mostly to projects that were already strong overall, not to weak apps with a Rovo agent bolted on.

### 1.3 What the winners said about why they built it (the only "why" evidence available)

- Secure Notes states the gap precisely: Jira "provides no private, ephemeral channel for confidential communication" [full, Devpost page above]. It was also one of three early submissions Atlassian's developer advocate highlighted mid-hackathon, praised for a "zero-knowledge architecture" [abstract, https://www.atlassian.com/blog/developer/codegeist-2025-forge-app-examples, WebFetch].
- Frank's team says they interviewed HR professionals and Solution Partners before building, and chose to model an employee as a Jira work item so that permissions, workflows and automations come for free [full].
- FleetOps' team says they picked the idea with Jira Product Discovery and RICE scoring from an existing backlog, and "focus has been on automatically creating as much as possible" at install time, with a step-by-step install guide [full].
- Compliant Workflows' author describes the gap as needing "uncommon overlapping expertise": Jira admins do not know FDA/ISO expectations and QA people do not know Jira's configuration model [full]. This is a solo entry with no AI and no Rovo.
- The same Atlassian advocate post gives three pieces of advice: solve real daily problems, use platform features instead of rebuilding them, and keep it simple ("a well-executed simple idea beats a poorly executed complex one" is the digest's paraphrase; exact wording unverified) [abstract, same URL].

## 2. Codegeist 2024 (first Rovo edition)

Winner list source: Atlassian blog [abstract, https://www.atlassian.com/blog/developer/codegeist-2024-winners, WebFetch]. Participant and submission counts: not stated in the post; unverified.

| Category | 1st | 2nd | 3rd |
|---|---|---|---|
| Teamwork Foundations | Images for Confluence (Capable Images): central image library inside Confluence | File Approvals for Jira: review and mark up files inside Jira | JiraDoc AI: Rovo turns Jira information into documentation |
| World-Class Software Development | Compass Whiteboard: whiteboard showing all Compass component dependencies, including transitive ones, with analysis for orphan nodes | Integrate with AWS for Jira: link AWS resources and CloudFormation environments to issues | Flowsense: visual flow/journey mapping board |
| High-Velocity Service Management | Runbook Rabbit: links runbooks to JSM request types, suggests next steps on each ticket and highlights the runbook sentences it used | Apwide Booking: resource booking in Jira with conflict detection and a Rovo agent | SLA Insights and Bottleneck Analytics for JSM |
| Executive Strategy and Planning | Campaign Analyser: joins Google Analytics results with Jira effort data, Rovo recommendations | Budgety: Rovo agent for budget analysis | Team Stress Analytics and Insights for Jira |

Bonus prizes (2024): Runs on Atlassian (Compass Whiteboard, Team Stress Analytics, Projects Insight Edge, File Approvals for Jira); Connect-to-Forge migration (Metaview, Issue Merger for Jira with Rovo agent, See All Unresolved Comments); Rovo (Budgety, Runbook Rabbit, Campaign Analyser) [abstract, same blog URL].

Details read from first-place Devpost pages (agent-reach read):
- **Runbook Rabbit** [full, https://devpost.com/software/runbook-rabbit-let-rovo-be-your-jira-agent-s-new-assistant]: solo developer; Forge + Rovo + Jira Automation triggers (issue created, comment created, field updated); React, tRPC; Runs on Atlassian with no egress. The author's stated differentiator is a human-in-the-loop design: it highlights the exact runbook sentences behind each AI suggestion so the agent can notice "when Rovo misses any important parts". The page also claims "no app tightly integrates these resources with Jira Service Management" (the author's claim, not independently checked).
- **Compass Whiteboard** [full, https://devpost.com/software/compass-whiteboard]: React, React Flow, Redux, Atlaskit. The author writes "This was my first experience using Atlassian Forge". On first open it "automatically builds a diagram for you", so it shows value with no setup. No AI.
- **Campaign Analyser** [full, https://devpost.com/software/marketing-campaign-tracker]: three-person team; Forge storage, Jira API, Google Analytics, React, Redux; idea came from the team's own marketing colleagues.
- **Images for Confluence** [full for the Inspiration section only, https://devpost.com/software/capable-images-for-confluence-asset-library-image-manager]: built from the team's own pain with scattered images. No AI mentioned in the section read. Modules not captured.

## 3. Codegeist Unleashed 2023 (AI-themed edition)

Source: Atlassian blog [abstract, https://www.atlassian.com/blog/development/codegeist-unleashed-2023-winners, WebFetch]. The post states over 1,700 participants across 80+ countries and a $172,500 prize pool, and gives names and links only, with no project descriptions.

| Category | 1st | 2nd | 3rd |
|---|---|---|---|
| Developer Experience | Ada AI | Junebug: AI Driven Security for Bitbucket | TLDR This Issue |
| Collaboration | Tably | videoloGGy | Nutshell for Confluence |
| Data-Driven Insights | Gomood (team at Deiser; also won the live Stage Show audience vote) | ConnieAI | AI Feedback Analyzer |

Other award groups listed without placements: Responsible AI (AI Release Notes, Meeting Miner, Rock Your Sprint Review, Scrum Masterika, Voice It Up); Storytelling (GPT Insights for Jira, Intelligent Helper for JSM, Magic Links AI, Magic Stories, VectorIA); Best of Region (AGile AI Assistant, AI Comment Assistant, deep-a, Spothelp).

Only one project page was read: **Tably** [full, https://devpost.com/software/tably-turn-confluence-pages-into-databases, agent-reach read]. Solo developer with two years of Confluence app experience. It extracts user-defined columns (text, numbers, dates, summary, sentiment) from a chosen set of Confluence pages into a table, lets the user review and edit the AI output, then exports to a page or CSV. Custom UI (React, Atlaskit, Vite); GPT-3.5 by default with a bring-your-own-backend option. What Ada AI and Gomood do: unverified (pages not read).

## 4. Codegeist 2022

Source: Atlassian blog [abstract, https://www.atlassian.com/blog/developers/codegeist-2022-hackathon-winners, WebFetch]. The post cites "over 3,000+ participants across 84 countries". No judge comments.

| Category | 1st | 2nd | 3rd | 4th |
|---|---|---|---|---|
| Business | FlowDingo: workflow visualisation in the Jira issue view | Publish to Cloud for Confluence | Talently: collaborative recruiting in Jira | Confluence Task Dashboard for Jira |
| IT | Reflexx: respond to bugs in your code faster | Release notes for Compass | PopFeedback | Virtual Agent for Jira Service Management |
| DevOps | AI Doctor for Jira: health check of Jira Cloud configuration | SyncUp: stay in sync with internal API changes | SprintEd | ContextQA |

Forge modules for 2022 winners: not stated in the post; project pages not read; unverified.

## 5. Patterns (inference from the sample above; confidence noted)

### 5.1 What kinds of problems win

1. **A gap inside one Atlassian product that the winner can state in one sentence.** Secure Notes (no private channel in Jira), File Field (no typed attachment fields), Compass Whiteboard (no transitive dependency view), Runbook Rabbit (runbooks not tied to request types), Images for Confluence (no shared image library). Confidence: high; it holds for at least one podium project in every category of 2024 and 2025.
2. **Platform-extension utilities beat "AI assistant for X".** Of the 9 podium winners in 2025, 4 have no LLM in the core (Secure Notes, File Field, Compliant Workflows, Sidekick4All) and 2 more use the Rovo agent only as a read/query layer over deterministic logic (YardMaster, and Frank's data model). Only Sherlock Sync and AI Backlog are LLM-first, and they placed 2nd and 3rd. Confidence: medium; n = 9 and one year.
3. **Trust, compliance and auditability recur.** Secure Notes (audit trail, zero-trust), Compliant Workflows (regulated industries), Immutable Ledger (bonus), Frank (permission-aware answers), Runbook Rabbit (shows its evidence). This fits the 2026 theme "Ship with confidence" directly. Confidence: medium.
4. **Specialized Industries rewards modelling a physical, non-software process in Jira objects.** FleetOps (vehicles as Assets, incidents in JSM) and YardMaster (vehicle as issue, yard as board), plus bonus winners Asset QR Manager and Graph Goose. Domain knowledge is visible in each write-up. Confidence: medium. A YardMaster-sized team (two people) placed 2nd here, which suggests this category was less contested than Software Teams in 2025; the per-category submission counts are unverified, so this is a guess.
5. **Evidence of talking to users shows up in winners.** Frank (HR interviews), FleetOps (RICE scoring), Compliant Workflows (author's consulting experience), Campaign Analyser and Images for Confluence (own team's pain). Confidence: medium.

### 5.2 How narrow the scope is

Narrow. Most winners are one capability in one or two surfaces: an issue panel plus an admin/global page is the commonest shape. The winners that touch three products (Frank, YardMaster) do it by reusing native objects (work items, custom fields, workflows, Confluence spaces) instead of building parallel systems. None of the verified podium winners is a general "copilot" or "command center". Projects pitched that way appear in the Rovo Dev bonus list and in the non-winning gallery (section 5.5).

### 5.3 How polished the UI is

- Not directly verified: I did not view screenshots or videos, so UI quality is inferred from the stack only.
- Stack evidence: Custom UI with React and Atlaskit/Atlassian Design System is the norm among first-place winners (Secure Notes, Frank, Compass Whiteboard, Campaign Analyser, Tably). FleetOps used UI Kit 2 and still took first, so UI Kit is not disqualifying.
- Secure Notes lists "full theme support" and multi-context UI; FleetOps and Frank each credit dedicated product designers on the team. Two of three 2025 first-place teams therefore had design capacity. With Design now 20% of the 2026 score, this matters more than before.

### 5.4 How AI is used by winners

- As a **secondary surface over the app's own structured data**: a Rovo agent that answers questions about records the app itself created (Secure Notes audit trail, FleetOps incident data, YardMaster yard data, Frank employee context).
- With **explicit grounding or review**: Runbook Rabbit highlights the source sentences; Tably has a review-and-edit step before export; Frank scopes answers by permission group.
- **Paid external LLMs are common among LLM-first winners** (Sherlock Sync via AWS + Claude; AI Backlog via Forge Remote + OpenAI; Tably via OpenAI). A zero-budget team cannot copy that pattern and should use the Rovo agent route, as Secure Notes, Frank, YardMaster and Runbook Rabbit did.
- "Runs on Atlassian" (no egress, Forge-hosted storage) was a bonus prize in 2024 and 2025 and several winners advertise it. It is **not** a listed bonus in the 2026 prize list supplied by the user, so it is now a design/impact talking point, not prize money.

### 5.5 What is common among non-winners (2025 gallery, pages 1 and 2 only, about 27 non-winning entries seen)

Source: [full, https://codegeistxawr.devpost.com/project-gallery and ?page=2, agent-reach read]. This is a small, non-random slice of the gallery (Devpost's default ordering), so treat it as indicative.

- **Theme-skinned AI sprint coaches.** "Pit Wall Strategist", "Pit Crew optimizer", "PitWall Focus", "Sprint Spotlight", "FlowSentry": several near-identical "AI detects sprint risk / stalled work / burnout" apps. Crowded and undifferentiated.
- **LLM generators and summarisers**: compliance checklist generators, standup report generators, natural-language Confluence search, AI financial analyst. One-shot prompt wrappers.
- **Grand agentic claims** ("AI governance firewall", "agent swarms", "agentic logistics management") with unquantified or unsourced impact numbers in the tagline (for example "recover $52K/year", "40% over-escalation").
- **Sensitive-domain pitches without evident domain grounding** (hospital handoffs, oncology documents).
- **Incomplete presentation**: empty or placeholder taglines. Note the counter-example: "Manufacturing 3d visualizer" won a Runs on Atlassian bonus with the tagline "Will fill later", so tagline polish alone did not decide bonus prizes in 2025.

### 5.6 Who wins (relevant to a first-time student team)

- Many winners are **experienced Atlassian ecosystem teams**. FleetOps' team members list Deiser as employer, and four of the same names are credited on Gomood, the 2023 first-place and Stage Show winner. File Field Cloud's team says they shipped the Server version in 2017. Secure Notes' lead maintains his own Forge SQL ORM. The name Julian Wolf is credited on both FlowDingo (2022, 1st) and Runbook Rabbit (2024, 1st); whether it is the same person is unverified but likely.
- **But newcomers and small teams do place**: Compass Whiteboard (2024, 1st) was the author's first Forge app; YardMaster (2025, 2nd) is a two-person team; Compliant Workflows (2025, 3rd) and Runbook Rabbit (2024, 1st) are solo.
- **Late starts are normal**: Devpost "started this project" dates for 2025 winners are 18 to 22 December 2025 for Sidekick4All, FleetOps, AI Backlog, File Field, YardMaster and Compliant Workflows, against a 22 December deadline. That is when the Devpost entry was created, not when coding began, so it does not prove a short build.

## 6. Implications for the four candidate ideas (evidence-based only; full attack belongs to other agents)

- **Spec drift detector**: closest past entries are Sherlock Sync (2025, 2nd; code-to-docs direction, LLM-first) and the non-winning "MergeMechanic" (2025; audits pull-request code against live Jira requirements, tagline uses the phrase "Logic Drift") and "DesignOps Nexus" (2025; design-token "drift detection" in the Jira ticket). So "drift" between artefacts is a known theme, has placed once, and has at least one unplaced near-neighbour. A Confluence-page-version-to-Jira-issue drift check was not seen in the pages read; that is absence in a partial sample, not proof of novelty. The deterministic core (version pinning plus section diff) matches pattern 5.1.2; the Rovo agent as explainer matches 5.4.
- **Decision memory**: no direct match among verified winners. Contradiction detection is inherently LLM-judgement-heavy, which is the profile of the 2nd/3rd-place and non-winning entries more than of first-place ones.
- **Capstone supervision evidence**: no education-sector winner in any verified edition. The Specialized Industries pattern (model a non-software process in Jira objects, show domain knowledge) supports it, and the team has real domain access as students. Risk: "individual contribution evidence" handles personal data about students, which the demo must avoid using for real people.
- **Release readiness gate**: sits near the crowded "AI sprint/delivery risk" cluster in the 2025 non-winner sample (FlowSentry, Sprint Spotlight) and near 2022's "Release notes for Compass". Differentiation would have to come from deterministic evidence rules, as Compliant Workflows did for workflow audits.

## 7. Open problems

1. No published judge rationale for any edition; all causal claims here are inference.
2. Submission counts per edition and per category are unverified, so win odds by category cannot be computed.
3. UI and video quality of winners were not inspected (no screenshots or videos viewed). Given Design and Presentation are 40% of the 2026 score, someone should watch the three 2025 first-place videos (Secure Notes: https://www.youtube.com/watch?v=1FOlNEBFGfY is linked from its Devpost page; the others are on their Devpost pages).
4. The Sherlock Sync URL mapping is probable, not confirmed.
5. Bonus-winner project pages (Graph Goose for Teamwork Graph usage, Smart Data Generator, Immutable Ledger) were not read. Graph Goose is the only verified past project that names Teamwork Graph and should be read before targeting the 2026 Teamwork Graph bonus.
6. Only two of an unknown number of 2025 gallery pages were sampled for non-winners; a keyword search of the full gallery for "drift", "decision", "release", "readiness", "capstone/education" has not been done.
7. No past edition had an MCP (`rovo:mcp`) or Marketplace-listing bonus, so there is no historical evidence on what wins those two 2026 bonuses.
8. Ada AI and Gomood (2023 first places) and all 2022 winners were not opened; their modules and AI use are unverified.
9. Whether the "Webinar: Inside Codegeist 2025: How the winners built on Forge" recording contains judge or organiser commentary is unknown; the community page returned only its title [abstract, https://community.atlassian.com/forums/App-Central-articles/Exclusive-Webinar-%F0%9D%97%9C%F0%9D%97%BB%F0%9D%98%80%F0%9D%97%B6%F0%9D%97%B1%F0%9D%97%B2-%F0%9D%97%96%F0%9D%97%BC%F0%9D%97%B1%F0%9D%97%B2%F0%9D%97%B4%F0%9D%97%B2%F0%9D%97%B6%F0%9D%98%80%F0%9D%98%81-%F0%9D%9F%AE%F0%9D%9F%AC%F0%9D%9F%AE%F0%9D%9F%B1-How-the-winners-built-on/ba-p/3203319, WebFetch].
