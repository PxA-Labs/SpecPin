# Submission checklist

Deadline: **Tuesday 22 December 2026, 12:00 pm Pacific** (23 December, 1:30 am IST). Aim to submit on 21 December.

Source: the official Codegeist 2026 rules and overview page. If this file and the rules disagree, the rules win.

## Eligibility

- [ ] Every team member is at least the age of majority where they live
- [ ] One team member is named as the Representative on Devpost
- [ ] All team members are added to the Devpost project

## The app

- [x] Built on Forge, with a manifest and at least one Forge module
- [x] Integrates with at least one of Jira, Confluence, Jira Service Management, Bitbucket, Teamwork Graph, Rovo (Jira and Confluence, run on the development site)
- [x] Deployed to the `production` environment (2.1.0, 17 Dec 2026)
- [x] Distribution set to *Sharing* in the developer console and the installation link copied
- [x] Installs and works on a second, empty site by following only the written instructions (16 Dec 2026)
- [x] First-run sample data lets a judge see the main flow in under two minutes (run on two sites, 16 Dec 2026)
- [x] No licence entry in the manifest (it blocks sharing by installation link)
- [ ] Works as shown in the video
- [x] Still eligible for "Runs on Atlassian" after the stage 4 manifest (the Forge CLI reported production 2.0.0 and 2.1.0 eligible)

## Demo video

- [ ] Under 5 minutes
- [ ] Shows the real app working end to end in Jira and Confluence
- [ ] States the problem, who it is for and why it matters
- [ ] Calls out how Forge is used and the bonus prize feature
- [ ] No copyrighted music and no third-party trademarks without permission
- [ ] Uploaded to YouTube and set to **public**

## Devpost form

- [ ] Category selected: Apps for Software Teams
- [ ] Bonus prize selected, with its write-up
- [ ] Installation link and step-by-step testing instructions
- [ ] Text description of features and functionality
- [ ] Explanation of how the project meets the technology requirement
- [ ] All materials in English
- [ ] Submitted and confirmed before the deadline

## Bonus prize (one)

- [ ] Rovo agent: the app includes a `rovo:agent` module with at least one action, shown working in the video (the agent was run on a production install on 16 Dec 2026; the video is still to do)
- [x] `app.rovo` metadata is required only for a `rovo:mcp` module, from 5 January 2027. SpecPin does not use `rovo:mcp`, so nothing is needed (Forge docs: <https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/>)

## Honesty checks

- [ ] Claims about other apps are worded as "the listing does not mention", not "cannot"
- [ ] Known misses from the acceptance suite are stated (12 of 12 cases pass; known limits are in `docs/judge-guide.md`)
- [ ] AI assistance is described accurately if asked
- [ ] Any quotes from interviews are used with permission
