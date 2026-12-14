# Bonus-track winners: what past Codegeist bonus prizes rewarded, and what that implies for 2026

Access date for every source: 2026-12-14.
Source marks: **[full]** = the page body was retrieved and read directly; **[abstract]** = only a model-generated summary of the page (WebFetch) or a search snippet was read.
Tools: WebSearch, WebFetch, and `curl` (Bash) for devpost.com pages, because WebFetch returned HTTP 403 on every devpost.com URL. Counts from Devpost galleries were produced by a local script over the downloaded gallery HTML; they are my counts, not figures published by Atlassian.

## 1. Bottom line

1. No past Codegeist had an MCP, Teamwork Graph or Marketplace bonus track. The only direct precedent is the Rovo bonus (2024: 3 winners, 2025: 6 winners). Everything said below about the other three tracks is inference from adjacent evidence, not from past winners.
2. The Rovo bonus has gone almost entirely to projects that also placed on the podium: 3 of 3 in 2024 and 5 of 6 in 2025. It rewarded a strong product that contained an agent, not the most sophisticated agent.
3. Likely least crowded with credible entries in 2026: **Teamwork Graph**, then **MCP**. Most crowded: **Rovo agents**. Marketplace is crowded by a different population (established vendors).
4. Best effort-to-credibility ratio for a first-time Forge team in 8 days: **MCP** (`rovo:mcp`), because its tools are the same `action` modules a Rovo agent already needs. Teamwork Graph is less crowded but carries the highest risk of an empty or failing judge install.
5. A submission can win at most one grand prize and one bonus prize, so target one bonus track properly rather than four thinly.

## 2. The 2026 bonus tracks as the rules define them

Source: Codegeist 2026 official rules, https://codegeist2026.devpost.com/rules [full] (curl).

| Track | Eligibility wording in the rules (condensed) |
|---|---|
| Best Agents - Rovo/Assignable agents | A Forge app including `rovo:agent`, `rovo:agentConnector`, or reusable `rovo:skill` and `rovo:action` modules that other agents can invoke as tools |
| Best app with Atlassian MCP | A Forge app that exposes tools via the Atlassian MCP server using the `rovo:mcp` module; may be combined with open-source skill.md files for third-party agents |
| Best apps with Teamwork Graph integration | Connects data into the graph and/or consumes data from the Teamwork Graph API |
| Best Marketplace published app | Published to the Marketplace or submitted for listing; provide the listing link or the Marketplace review ticket link |

Other rule facts that matter here (same source):

- Six winners per track at $1,500; "The same Submission can win up to one Grand Prize and one Bonus Prize."
- The submitter selects the bonus prizes entered and must "provide any applicable write-up associated with the Bonus Prize selected". The sponsor may reassign a project between bonus prizes.
- The project must install in a judge's test environment from an installation link and behave as shown in the video.
- Pre-existing apps are allowed if updated or rebuilt on Forge during the submission period. Established vendors can therefore enter existing products.

Organiser signals (https://codegeist2026.devpost.com/updates [full], curl):

- "24 bonus prizes. Is your app eligible?" update restates the four tracks and advises Marketplace entrants to submit the listing early so the review ticket link is available.
- A dedicated webinar (3 Dec 2026) was run for the "Assignable Agents" bonus category, covering Forge Remote Agents and the A2A protocol.
- Entrants are told to use the free Rovo-enabled Codegeist development site (`forge site provision`), because Rovo may be unavailable on standard trials.
- Demo-video tip: "Call out how you use Forge, plus any bonus prize features."

## 3. Field size

| Year | Registered participants (Devpost home page) | Submissions in public gallery (my count) | Bonus prizes |
|---|---|---|---|
| 2024 | 3,704 | 143 | 10 (4 Runs on Atlassian, 3 Connect to Forge, 3 Rovo) at $1,000 |
| 2025 | 3,495 | 308 | 18 (6 Runs on Atlassian, 6 Rovo Apps, 6 Rovo Dev) at $2,000 |
| 2026 | 10,211 (on 2026-12-14) | gallery not yet published | 24 (4 tracks x 6) at $1,500 |

Sources: https://codegeist.devpost.com/ [full], https://codegeistxawr.devpost.com/ [full], https://codegeist2026.devpost.com/ [full], and the project-gallery pages of the 2024 and 2025 sites (6 and 13 pages) [full], all via curl.

Extrapolation (mine, not a published figure): submissions were 3.9% of registrants in 2024 and 8.8% in 2025. The same range applied to 10,211 registrants gives roughly 400 to 900 submissions in 2026. Treat this as an order-of-magnitude guess; the registrant count may be inflated by broader promotion (the event is also listed on Internshala, https://internshala.com/competitions/codegeist-2026-build-with-context-ship-with-confidence/ [abstract], WebSearch).

## 4. Past bonus winners closest to this year's tracks

Prize labels below are taken from each project's Devpost page ("Winner" badges), which is the authoritative record. Note: a WebSearch summary of the Atlassian 2025 winners blog wrongly placed Graph Goose and Asset QR Manager under "Best Rovo Apps"; their Devpost pages show "Bonus: Best Runs on Atlassian Apps".

Winner lists: https://www.atlassian.com/blog/developer/meet-the-winners-of-codegeist-2025-atlassian-williams-racing-edition [abstract] (WebFetch) and https://www.atlassian.com/blog/developer/codegeist-2024-winners [abstract] (WebFetch), cross-checked against the Devpost pages below.

### 4.1 Rovo bonus winners, 2025 ("Best Rovo Apps": projects that "use Forge rovo:agent and action modules")

Bonus definition: https://codegeistxawr.devpost.com/ [full] (curl).

| Project | Also placed | What it did | Depth of Rovo use, as described on its own page | Source |
|---|---|---|---|---|
| Frank. | 1st, Business Teams | People/HR management inside Jira and Confluence; each employee is a Jira work item; a Rovo agent answers employee HR questions using role, manager and lifecycle stage plus Confluence policy pages | Deep. Agent grounded in a real domain model with permission groups; "Built with" lists forge-rovo-agent, forge-rovo-actions, "context-aware AI with scoped actions". Eight-person team including designers and marketers. Page says the team interviewed HR professionals and solution partners | https://devpost.com/software/mystery-nt6xau [full] |
| FleetOps | 1st, Specialized Industries | On each JSM incident: analyses the attached photo, classifies and rates the incident, looks for the licence plate, asks the assignee for missing information, links or creates the vehicle in Assets, posts recommendations. A Rovo agent answers fleet-level questions | Medium-deep, but the heavy lifting is not Rovo: the page says it combines "OpenAI GPT-4o Vision" with a Rovo agent, plus Forge Storage, Assets, entity properties and the events queue. Claims 85% test coverage. Team from an established Marketplace vendor (Devpost profile titles name Deiser) | https://devpost.com/software/fleetops-smart-incident-reporting-for-fleet-operations [full, first ~5,500 characters of the story] |
| YardMaster | 2nd, Specialized Industries | Yard and warehouse logistics modelled in Jira: each vehicle is an issue, workflow transitions track gate-in to gate-out, QR codes, dock and parking allocation logic, Confluence shift reports, JSM for exceptions | Thin to medium. Rovo agent is described only as a "virtual yard assistant" for natural-language queries over Jira and Confluence data. The non-LLM allocation logic and domain model carry the project. Two-person team | https://devpost.com/software/test-6y0chd [full] |
| Sidekick4All | 2nd, Business Teams | Two-way sync between Jira and Google/Microsoft calendars: issues create focus blocks, meetings become worklogs. Already on the Marketplace | Unclear, possibly thin. The page's story does not describe an agent; under "What's next" it lists "Rovo agents with multiple actions". What the submitted build contained is unverified | https://devpost.com/software/sidekick4all-time-tracking-and-capacity-management [full] |
| AI Backlog for Jira | 3rd, Software Teams | Classifies backlog items into user-defined strategy categories and drafts sprints respecting capacity and allocation percentages | Thin. Page says it is built on Forge and Forge Remote with the team's own backend calling OpenAI; the only Rovo statement is "Rovo Chat was a first for us and came with its own learning curve" | https://devpost.com/software/ai-backlog-for-jira [full] |
| Smart Data Generator for Jira | none | Generates realistic Jira projects, issues, sprints, comments and worklogs at scale for demos and testing. Already on the Marketplace | Medium. A "Rovo Data Generator" agent creates issues from natural-language prompts, as one feature beside a full deterministic generator UI | https://devpost.com/software/smart-data-generator-for-jira [full, first ~3,800 characters] |

### 4.2 Rovo bonus winners, 2024 ("Best Rovo Apps": projects that "utilize Rovo")

Bonus definition: https://codegeist.devpost.com/ [full] (curl).

| Project | Also placed | What it did | Depth of Rovo use | Source |
|---|---|---|---|---|
| Runbook Rabbit | 1st, High-Velocity Service Management | Links runbooks to JSM projects and request types; when an issue is created, commented or updated, Rovo reads the runbook, suggests next steps and the app highlights the exact runbook passages used | Deep in design, small in size. Rovo invoked through Jira Automation; the distinctive part is deterministic: traversing Atlassian Document Format to highlight source sentences so a human can check the AI. Solo developer. No data egress | https://devpost.com/software/runbook-rabbit-let-rovo-be-your-jira-agent-s-new-assistant [full] |
| Budgety | 2nd, Executive Strategy and Planning | Rovo agent over an existing budgeting app: cost categorisation, direct/indirect and CapEx/OpEx analysis, monthly and cumulative analysis, charts rendered in agent replies | Deep on agent plus actions (the page discusses prompt and data actions at length), but built on a pre-existing product and a pre-existing agent | https://devpost.com/software/budgety-financial-management-assistant [full, first ~3,500 characters] |
| Campaign Analyser | 1st, Executive Strategy and Planning | Joins Google Analytics results with Jira effort data per marketing campaign; Rovo gives recommendations | Medium. The integration and unified data view are the product; Rovo is the insight layer | https://devpost.com/software/marketing-campaign-tracker [full, first ~3,500 characters] |

### 4.3 Closest precedents for Teamwork Graph

There was no Teamwork Graph prize before 2026. Two 2025 submissions used the term in title or tagline (2 of 308, my count over the gallery):

- **Graph Goose** (winner, Best Runs on Atlassian, 2025; solo developer, the same author as Runbook Rabbit). Maps Jira entities onto interactive 3D models from OBJ files; admin 3D editor maps model nodes to queries; work item view highlights affected parts; dashboard gadget. Despite the name, the page describes mapping via JQL filter results and says "Upcoming Teamwork Graph APIs will allow support for more object types", so it did not call a Teamwork Graph API. It depended on the Forge Object Store EAP and worked fully only in a preview environment. https://devpost.com/software/graph-goose-your-teamwork-graph-mapped-to-the-real-world [full]
- **Heatmap Insights** (not a winner). Contribution heatmap across Jira and Confluence built with REST calls "using Teamwork Graph principles"; the page says the Teamwork Graph API was then in EAP and planned for later. https://devpost.com/software/teamwork-insight-heatmap [abstract, keyword extraction only]

Conclusion: no past Codegeist winner is known to have actually called the Teamwork Graph API or built a graph connector. 2026 is the first year real usage is rewarded.

### 4.4 Closest precedents for MCP

There was no MCP prize before 2026, and `rovo:mcp` did not exist then. Zero of 308 titles or taglines in the 2025 gallery, and zero of 143 in 2024, contain "MCP" (my count). Two 2025 bonus winners mention MCP in the body, neither as an exposed MCP server:

- **Rovo Autonomous Team Orchestrator** (Best App built using Rovo Dev): says agents "follow Model Context Protocol (MCP) principles"; no exposed MCP server is described. https://devpost.com/software/rovo-autonomous-team-orchestrator [full, first ~2,600 characters plus keyword extraction]
- **Sync for Confluence** (Best App built using Rovo Dev): used the Forge MCP as a development aid for the coding agent. https://devpost.com/software/sync-for-confluence [full, first ~2,600 characters plus keyword extraction]

### 4.5 Closest precedents for Marketplace

No past Marketplace-listing prize. Adjacent evidence:

- 2024 "Best Connect to Forge" (3 winners: Metaview, Issue Merger for Jira with Rovo agent, See All Unresolved Comments) rewarded existing vendor apps migrated to Forge; none placed on the podium. https://www.atlassian.com/blog/developer/codegeist-2024-winners [abstract]
- Winner pages whose "Try it out" links point to marketplace.atlassian.com (my script check): 5 of 16 winning projects in 2024 (Capable Images, Apwide Booking, SLA Insights, Team Stress Analytics, Metaview) and 3 of 21 in 2025 (Sidekick4All, File Field Cloud, Smart Data Generator). Source: the individual Devpost winner pages [full for the link section].

Listed apps from existing vendors are therefore a regular presence among winners even without a dedicated prize, and the 2026 rules explicitly admit pre-existing apps that were updated during the period.

### 4.6 Other Atlassian competitions

- Codegeist Unleashed 2023 (1,686 participants on its page) had Responsible AI, Storytelling and Regional bonus prizes, none comparable to the 2026 tracks. https://codegeistunleashed.devpost.com/ [full] (curl)
- An Atlassian Community post announces "Rovo Competition" winners; WebFetch returned only the title, so format, winners and criteria are **unverified**. https://community.atlassian.com/forums/Atlassian-AI-Rovo-articles/Are-you-one-of-our-Rovo-Competition-WINNERS/ba-p/3212718 [abstract]
- No Atlassian hackathon with an MCP or Teamwork Graph winners list was found (WebSearch, one query; absence of evidence only).

## 5. Patterns in how bonus prizes were awarded

Computed from the "Winner" badges on the 37 winning Devpost pages for 2024 and 2025 [full for the badge section].

| Bonus track | Year | Winners that also placed 1st-3rd |
|---|---|---|
| Best Rovo Apps | 2024 | 3 of 3 |
| Best Rovo Apps | 2025 | 5 of 6 |
| Best Runs on Atlassian | 2024 | 3 of 4 |
| Best Runs on Atlassian | 2025 | 1 of 6 |
| Best Connect to Forge | 2024 | 0 of 3 |
| Best App built using Rovo Dev | 2025 | 0 of 6 |

Readings (interpretation, mine):

1. A bonus tied to a product feature (Rovo) has tracked overall quality. The judges appear to pick the best overall apps that qualify, not the apps that push the feature furthest. AI Backlog won the Rovo bonus while describing an OpenAI backend over Forge Remote.
2. A bonus tied to a process or eligibility condition (Rovo Dev write-up, Connect migration) has gone to projects outside the podium. These are the realistic bonus targets for a team that does not expect to place.
3. No 2024 or 2025 project won two bonus prizes, and the 2026 rules cap it at one. With four tracks and podium apps likely to qualify for several, each podium app still absorbs only one bonus slot.
4. The one non-podium Rovo bonus winner in 2025 (Smart Data Generator) and the non-podium Runs on Atlassian winners (Graph Goose, Asset QR Manager, Immutable Ledger, Manufacturing 3D visualizer, PitStop) were complete, narrowly scoped tools with a clear single job, not broad platforms.
5. Small teams can win: Runbook Rabbit and Graph Goose were solo; YardMaster had two members; Asset QR Manager's page reads as a first Forge project by a five-person team.

## 6. Which 2026 track is likely least crowded

There is no direct data: the 2026 gallery is unpublished. The ranking below combines (a) how often the technology appeared in 2025, (b) how hard it is to qualify, and (c) organiser emphasis. It is a judgement, not a measurement.

| Track | Barrier to qualify | Evidence on expected volume | Expected crowding by credible entries |
|---|---|---|---|
| Rovo agents | Low. One `rovo:agent` with a prompt qualifies | At least 37 of 308 titles/taglines in 2025 mentioned Rovo, and 17 of 143 in 2024 (lower bounds; body text not counted). 2026 announcement leads with "autonomous Rovo Agents" (https://community.developer.atlassian.com/t/heads-up-developers-codegeist-2026-is-officially-open/103506 [abstract]); dedicated organiser webinar; free Rovo-enabled dev site | Highest. Past winners were nearly all podium apps |
| Marketplace | Low in skill, moderate in admin. "Submitted for listing" plus a review ticket link is enough | Established vendors already appear among winners with listed apps; pre-existing apps are eligible; organisers remind entrants to submit early. Atlassian aims for a review decision within one week but states times vary (https://developer.atlassian.com/platform/marketplace/listing-forge-apps [abstract]); community threads report waits of two to three weeks and inaccessible review tickets (WebSearch snippets of community.developer.atlassian.com threads, e.g. https://community.developer.atlassian.com/t/two-forge-apps-stuck-in-marketplace-review-for-months-no-feedback-provided/99096 [abstract]) | High, and the competition is polished vendor products |
| MCP (`rovo:mcp`) | Low once actions exist. The module is a name plus a `tools` list of `action` keys (up to 50, one module per app) | New: module in Preview, external-client access confirmed in preview on 5 Oct 2026 per an Atlassian reply (https://community.developer.atlassian.com/t/external-ai-access-and-teamwork-graph-integration-for-forge-apps/102929 [abstract]). Zero title/tagline mentions in 2025. Because it is cheap, many agent entries may add it as an afterthought | Medium in raw count, low in entries where MCP is the point of the product |
| Teamwork Graph | Highest. API in Preview; raw Cypher unavailable to new apps, so queries must be curated or registered as persisted queries; per-object-type scopes; the org admin must grant scopes at install and missing scopes fail silently with empty results | 2 of 308 title/tagline mentions in 2025 and neither actually called the API. Sources: https://developer.atlassian.com/platform/teamwork-graph/api-reference/overview/ [abstract], https://developer.atlassian.com/platform/teamwork-graph/call-the-teamwork-graph-api/ [abstract], https://developer.atlassian.com/platform/teamwork-graph/limitations-and-considerations/ [abstract] | Lowest |

Verdict: **Teamwork Graph is probably the least crowded, MCP second.** The same barrier that thins the Teamwork Graph field also makes it the riskiest for this team: a judge who installs on a fresh site without granting graph scopes, or whose site has little graph data, sees nothing and gets no error. MCP is nearly as uncrowded in terms of serious entries and is far more forgiving.

A counter-argument to keep in view: a low-crowding track with six prizes still goes to the six best qualifying apps, and section 5 shows these tend to be the best apps overall. Track choice raises the odds only if the core product is already competitive.

## 7. Minimum depth for a credible entry, per track

"Credible" here means: a judge who installs the app can see the track technology doing necessary work, not decoration. These thresholds are my inference from the winners in section 4 and the docs cited; none is an official requirement.

### Rovo agents
- Technically eligible: one `rovo:agent` module. That is not competitive.
- Credible minimum: one agent with 2-4 `action` modules, at least one that reads app-owned state (Forge storage or SQL) and at least one that writes back to Jira or Confluence; conversation starters that work on a fresh site; and a deterministic core that works without the agent (YardMaster's allocation logic, Runbook Rabbit's passage highlighting, Smart Data Generator's generator). An agent that only answers questions over Jira data is the weakest pattern that still won, and it won attached to podium-grade products.
- Differentiators given 2026 wording: actions packaged for reuse by other agents (`rovo:skill` is in Preview; https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent/ [abstract]) and use from Jira/Confluence automation rules, which the agent docs list as a supported invocation point.
- `rovo:agentConnector` is not realistic for this team: it registers an agent hosted outside Atlassian and requires an A2A 1.0 JSON-RPC server (https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent-connector/ [abstract]). That needs external hosting, which conflicts with the no-budget constraint.
- Cost note: agent docs do not address LLM billing (unverified); the Codegeist dev site is Rovo-enabled.

### MCP
- Technically eligible: `rovo:mcp` exposing one action (the hello-world tutorial does this in a few CLI steps; https://developer.atlassian.com/platform/forge/build-a-hello-world-rovo-mcp/ [abstract]). Requires Forge CLI 13.3.0+ and Rovo activated on the site.
- Credible minimum: 3-6 tools that expose the app's own computed context (not a re-wrap of Jira REST), with typed inputs and clear descriptions; at least one read tool and one write or verify tool; demonstrated twice in the video, once from a Rovo Studio agent and once from an external MCP client at `https://mcp.atlassian.com/forge/<appId>`; plus a short open-source skill.md, since the rules mention it explicitly.
- Judge-install trap: external MCP exposure is off by default and an admin must enable the tools under Atlassian Administration > Apps > Sites > site > Connected apps (https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/ [abstract]). Put this step in the install instructions and show it in the video. An Atlassian reply in the community thread says the site does not need Rovo licensed for an external client to connect [abstract].
- Deadline trap: from 5 January 2027 (the first day of judging), apps defining `rovo:mcp` must also define `app.rovo` metadata or future deployments are blocked (same module reference page [abstract]). Add the metadata before submitting. Exact metadata fields: unverified, check the page.

### Teamwork Graph
- Technically eligible: either one `requestTeamworkGraph` call or one connector ingesting objects.
- Credible minimum (consume side): at least one multi-hop relationship query whose answer could not be obtained from a single Jira or Confluence REST call, registered as a persisted query, with every traversed object type scoped; visible graceful handling of empty results; and seeded data so a fresh site returns something.
- Credible minimum (connect side): a connector that pushes app-owned records into the graph. An Atlassian reply suggested the Document object type as a default for Forge-stored records [abstract]. The connector manifest page was last seen labelled EAP in a search snippet while an Atlassian blog says connectors are generally available; current status is **unverified**. Limitations page states connectors are available only for apps installed into Jira and the API only for apps installed into Jira or Confluence.
- Risk for this team: high. Preview API, schema may change with one month's notice, org-admin scope grant, silent empty results, and unknown graph contents on a fresh site.

### Marketplace
- Eligible: listing submitted and review ticket link provided. Approval is not required by the rules.
- Credible minimum: production deployment, sharing enabled, a free listing with privacy and security details, end-user terms, scope justifications and documentation. Submit by about day 3 so the ticket link exists; the review will likely not complete before 22 December.
- For a student team this is paperwork on top of the build, competing against vendor products. It is a reasonable secondary checkbox only if the app is finished early. A free listing is the appropriate choice for a university project.

## 8. Recommendation for this team

1. Build one deterministic core, wrap it in 3-5 `action` modules, and reuse those actions three ways: in a `rovo:agent`, in `rovo:mcp` tools, and (if time allows) a `rovo:skill`. One body of work then satisfies the Rovo track definition and the MCP track definition.
2. Select **MCP as the primary bonus track** in the submission and write the bonus write-up around it. Tick the Rovo agents track as well, on the understanding that it is the crowded one and that only one bonus can be won.
3. Treat Teamwork Graph as a stretch goal only after a day-2 spike proves that a persisted query returns non-empty data on the Codegeist dev site. If the spike fails, drop it without regret.
4. Treat Marketplace submission as optional and decide on day 3.
5. Whatever the track, the past evidence says the bonus follows the quality of the whole product. Spend the saved time on first-run seeding, install instructions and the video.

## 9. Open problems

1. The 2026 gallery is unpublished, so all crowding estimates are indirect. The ranking in section 6 could be wrong if `rovo:mcp` turns out to be widely adopted because it is cheap.
2. Whether judges score bonus tracks on depth of track technology or on the general rubric is not stated in the rules. Past awards suggest the general rubric dominates, but that is inferred from outcomes.
3. What a fresh Codegeist dev site returns from the Teamwork Graph API, and whether a judge's site will have graph scopes granted, is unverified and needs a hands-on spike.
4. Teamwork Graph connector release status (EAP versus GA) is contradictory across sources and unverified.
5. The exact `app.rovo` metadata required from 5 January 2027 was not read in the primary doc.
6. Whether Rovo agent conversations or `rovo:mcp` tool invocations incur any cost to the developer is not addressed in the docs read; unverified.
7. Sidekick4All's actual Rovo implementation at submission time is unverified; its page lists Rovo agents under future work despite the Rovo bonus badge.
8. FleetOps, Budgety, Campaign Analyser, Smart Data Generator and three Rovo Dev winners were read only in part; the full "challenges" and "what we learned" sections may contain further detail on depth.
9. Devpost story text is self-reported by entrants. None of the described implementations was independently verified against source code or a live install.
10. The Atlassian "Rovo Competition" winners post could not be read; it may be a closer precedent for the agents track than Codegeist.
11. Marketplace review duration in December 2026 is unknown; only an official one-week target and anecdotal longer waits were found.
