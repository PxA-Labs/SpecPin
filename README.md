# SpecPin

**Know when the spec you are building from has changed.**

SpecPin is an Atlassian Forge app for Jira and Confluence. It records which version and which sections of a Confluence page a Jira issue was built against. When the page changes, SpecPin compares it section by section and flags only the issues that rely on a changed section.

Built for [Codegeist 2026](https://codegeist2026.devpost.com) in the *Apps for Software Teams* category.

> **Status: stage 4 merged; production version 2.0.0 deployed.** The app of stages 1 to 3 (comparison engine, pins, page-update detection, issue panel, byline item, overview page) is merged. Its main loop was run on the team's development site on 15 December 2026. Sample data and the Rovo agent were run once on the team's development site on 16 December 2026 (one issue, one account). On 16 December 2026 the production version was installed from the installation link on a new, empty site and the judge guide was followed end to end (no Rovo on that site). See [Status](#status).

## The problem

Acceptance criteria often live on a Confluence page that a Jira issue links to. When someone edits that page mid-sprint, the person doing the work has two options today:

- watch the whole page and be notified about every edit, relevant or not, or
- watch nothing and find out at review or QA.

Jira does not know which version of the page an issue was built against, so a spec change reaches either everyone or no one.

## How it works

1. **Pin.** In the Jira issue panel, pin the issue to one or more sections of a Confluence page at its current version.
2. **Detect.** When the page is updated, SpecPin fetches the new version, splits it into sections at headings, and compares each section with the pinned one. The comparison is deterministic code, not an LLM.
3. **Flag.** Only issues pinned to a changed section are flagged. Formatting-only edits flag nothing.
4. **Resolve.** The issue shows which pinned sections changed, with two actions: *Acknowledge* (keep working against the old version) or *Re-pin* (accept the new version). SpecPin says that text changed, not what changed: it stores no page text. A before and after view is planned, not built.
5. **Inform the author.** On the Confluence page, a byline item lists the Jira issues pinned to the page and how many are flagged.

See [docs/architecture.md](docs/architecture.md) for the design and its known limits.

## Status

| Item | State |
|---|---|
| Comparison engine with unit tests | Done: 12 of 12 acceptance cases |
| Pin storage, page-update detection, issue panel | Run on the team's development site on 15 Dec 2026: edit outside the pinned sections gives no flag, a text edit inside gives a flag, bold-only and empty-line edits give no flag, Re-pin, Check now and Acknowledge work |
| Confluence byline item, overview page | Checked on the development site and on a new, empty site, 16 Dec 2026 |
| App version 3.1.0 eligible for "Runs on Atlassian" | Verified by the team, 15 Dec 2026 |
| Sample page and guided steps (one-click demo data) | Run on the development site, 16 Dec 2026: no flag on the formatting-only and unpinned edits, flag on Refunds only for the requirement change |
| Rovo agent with one read-only action | Run on the development site, 16 Dec 2026: reported the same result as the panel |
| Hardening from the stage 3 review | Written and unit-tested, not yet run on a real site. This includes the panel: trust-aware banner and rows (no green "Unchanged" unless the pin is verified), viewers see no pin form, and Reload keeps the view |
| Stage 4 screens: sample offer, sample guide, agent button | Written. Their text and decisions are unit-tested in `view-model.js`. The `.jsx` screens are not unit-testable; the sample offer, sample guide and agent button were used once on the development site, 16 Dec 2026 |
| Eligibility for "Runs on Atlassian" with the stage 4 manifest | Reported eligible by the Forge CLI for development 4.0.0 and production 2.0.0 |
| Before and after text view | Planned, not built |
| Clean install on a second, empty site | Done 16 Dec 2026, from the installation link: install, sample page, three steps, byline, overview, page event after a hand edit, Remove pin. Rovo not available on that site |

Details and checks still to run: [docs/contracts/stage-4.md](docs/contracts/stage-4.md). For people trying the app: [docs/judge-guide.md](docs/judge-guide.md).

## Repository layout

| Path | Contents |
|---|---|
| `specpin/` | The Forge app: manifest, backend functions, UI Kit frontend |
| `docs/architecture.md` | Components, data flow, data model, limits |
| `docs/development.md` | Environment setup, deploy, install, logs, troubleshooting |
| `docs/testing.md` | Test strategy and the acceptance suite |
| `docs/decisions/` | Architecture decision records |
| `docs/judge-guide.md` | Install, a two-minute walkthrough, what each screen means, limits |
| `docs/demo-outline.md` | Facts to show in a demo video |
| `docs/contracts/` | Contracts for each stage |
| `docs/submission-checklist.md` | What the hackathon submission requires |
| `docs/research/` | Idea research: ranked ideas, prior work, Forge capability notes |
| `docs/hackathon/` | Judging rubric |

## Quick start

Requires Node.js 22 or 24 and the Forge CLI. Full instructions are in [docs/development.md](docs/development.md).

```sh
cd specpin
npm install
forge lint
forge deploy -e development
forge install --upgrade -e development
```

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. In short: branch from `main`, write tests first for comparison logic, keep pull requests small, and never commit credentials.

## Licence

No licence has been chosen yet. Until one is added, all rights are reserved by the authors.
