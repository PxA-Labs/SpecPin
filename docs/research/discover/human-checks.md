# Human checks

Date: 2026-12-14. These are things the AI process could not settle. Each has an owner to assign and a latest day.

## 1. Read the rules yourself (day 1, one person, 30 minutes)

Open https://codegeist2026.devpost.com/rules in a browser and confirm the points below. They were read from the downloaded page text on 2026-12-14, not from a browser.

- Every team member is at least the age of majority where they live, and none lives in an excluded country or region. The page lists exclusions; check the full list against the team.
- One person is appointed as the team's Representative.
- "The same Submission can win up to one Grand Prize and one Bonus Prize."
- Video under five minutes, public on YouTube, shows the app working.
- The app installs from an installation link into a judge's test environment and works as shown in the video.
- Judging runs 5 January to 3 February 2027, so the app must stay deployed and installable until then.
- A second submission must be "unique and substantially different". Do not enter the same code twice under two categories.
- No team-size limit was found in the text searched. Confirm.

## 2. Questions for the organisers (Devpost discussion tab or the Atlassian developer forum)

Worded so they do not reveal the idea.

1. "Will judges' test sites have Rovo enabled? If an app includes an optional Rovo agent or MCP tools, will judges enable external MCP exposure, or should the video carry that part?"
2. "For an app compatible with both Jira and Confluence (one required, one optional), is a two-step install acceptable, and will judges' sites have both products? Is Jira Service Management available on them?"
3. "Can a submission select more than one bonus prize on the form, given it can win only one?"
4. "May we redeploy bug fixes or manifest metadata after the deadline and before judging starts? The `rovo:mcp` docs require `app.rovo` metadata from 5 January 2027."
5. "Must the installation link point to the production environment?"
6. "Does a paid-only Marketplace listing that has been submitted for review count for the Marketplace bonus?" (Only if the team reconsiders that bonus.)

## 3. Technical questions for the developer community (ask only if the day-1 spikes are unclear)

1. "In a Forge app compatible with Jira (required) and Confluence (optional), are Confluence product events delivered to trigger modules once Confluence is connected?"
2. "Does `GET /wiki/api/v2/pages/{id}?version=N&body-format=storage` return the body of a historical version?"
3. "When a resolver edits a page as the user, is `avi:confluence:updated:page` delivered to the same app, and is `selfGenerated` true?"
4. "Is there an API a Forge app can call to link a knowledge-base space to a service project?" (Only for I4.)

## 4. Facts to recheck before they go into the Devpost text or the video

| Fact | Why recheck | Who and when |
|---|---|---|
| Whether Requirement Yogi Cloud flags a linked Jira issue when the requirement changes | Decides how I1's novelty is worded. Docs say linking issues does not trigger suspects; they do not say what the issue shows. | Install the trial, day 1 |
| Whether a similar entry exists in the 2026 gallery | Gallery was unpublished on 2026-12-14. One web search found none. | Check the gallery daily; search Devpost for "spec", "pin", "Confluence version" |
| SpecGuard MCP: does its code use page versions? | Only the README was read. | Read `src/` in the repository, day 2 |
| The three other Community threads on "tell the issue when the linked page changes" | Only one of four was opened in the final check. | Open each before citing "four threads" |
| The answers on thread 3268057 | Only the question and the first lines of the accepted answer were read. | Only if I6 is chosen |
| Every rival comparison | Listings were read, apps were not installed. Use "the listing does not mention". | Before the write-up, day 7 |
| Vote and install counts | Snapshot of 2026-12-14. | Re-read on day 7 |
| The final app name | "SpecPin" was not checked for clashes on the Marketplace, on Devpost or as a trademark. | Before recording, day 7 |
| "Several 2025 podium apps had no LLM in the core" and "most Rovo bonus winners were podium apps" | Counted by a recon agent from Devpost write-ups; not recounted. | Do not use as a number in the pitch |
| Forge free allowance covers the app through the judging period | Pricing page was read only for Rovo billing. | Day 6 |

## 5. Borderline items that need a human decision

1. **Interviews with faculty, support staff or practitioners.** Informal conversations are useful for every idea. Whether quoting a faculty member or campus helpdesk staff in a public submission needs departmental permission is a question for the team's faculty mentor. Get the answer before any conversation is quoted. Record roles only, ask about practice only, take no screenshots or ticket data.
2. **I10 (capstone supervision).** Dropped for this deadline. If the team revives it later, a tool that lets a supervisor monitor students is sensitive even at team level, and the mentor should decide whether it needs an ethics or consent step.
3. **Returning page text to an AI agent (I3 layer).** Page text is written by people other than the agent's user and can contain instructions. The team decides whether the action returns facts only, or facts plus a delimited, length-capped quote.
4. **Storing section text.** If spike B fails, I1 must store the normalised text of pinned sections in Forge storage. That changes the privacy statement from "hashes only". The team decides and writes it down.
5. **Customer conversations (I4 only).** The app would read service-desk comments. Decide scopes and whether any backfill of old comments is offered at all.
6. **Audit wording (I6 only).** No claim about any standard, about auditors' acceptance, or about sample-size sufficiency. Someone on the team owns checking the video narration for this.
7. **AI tools used to build the app.** The rules page text read here requires original work owned by the entrant. If the team uses AI coding tools, check the rules and Devpost guidance on disclosure and say what was used.

## 6. Questions only the team can answer

These decide the Impact score more than any feature.

- Who, by role, has had a spec page change under them mid-sprint? An internship team, a senior on a product team, a faculty guide running Jira projects?
- What did that person do when it happened, and how long was it before they noticed?
- How do they link issues to pages: the "Confluence content" link, a pasted URL, or a Jira macro on the page? If it is mostly pasted URLs in the description, auto-pin from remote links will miss them.
- Do they keep acceptance criteria on the page at all, or copy them into the issue because of this very problem?
- How will the team measure success in the demo if the differ only reaches 10 of 12?

Two or three honest answers, quoted by role with permission, are worth more than another feature.
