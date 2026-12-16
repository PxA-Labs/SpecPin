<p align="center"><img src="media/logo/final/specpin-logo-light.png" alt="SpecPin. A PxA Labs project" width="520"></p>

# SpecPin

**Know when the spec you are building from has changed.**

SpecPin is an Atlassian Forge app for Jira and Confluence. It records which version and which sections of a Confluence page a Jira issue was built against. When the page changes, SpecPin compares it section by section and flags only the issues that rely on a changed section.

Built for [Codegeist 2026](https://codegeist2026.devpost.com) in the *Apps for Software Teams* category.

> **Status:** feature-complete and deployed to production (version 2.1.0). Installed from the installation link on a new, empty site and tested end to end on 16 December 2026. See [Status](#status).

## The problem

Acceptance criteria often live on a Confluence page that a Jira issue links to. When someone edits that page mid-sprint, the person doing the work has two options today:

- watch the whole page and be notified about every edit, relevant or not, or
- watch nothing and find out at review or QA.

Jira does not know which version of the page an issue was built against, so a spec change reaches either everyone or no one.

## How it works

1. **Pin.** In the Jira issue panel, pin the issue to one or more sections of a Confluence page at its current version.
2. **Detect.** When the page is updated, SpecPin fetches the new version, splits it into sections at headings, and compares each section with the pinned one. The comparison is deterministic code, not an LLM.
3. **Flag.** Only issues pinned to a changed section are flagged. Formatting-only edits flag nothing.
4. **Resolve.** The issue shows which pinned sections changed, with two actions: *Acknowledge* (keep working against the old version) or *Re-pin* (accept the new version). SpecPin says that text changed, not what changed: it stores section heading titles and hashes, not the page body text. A before and after view is planned, not built.
5. **Inform the author.** On the Confluence page, a byline item lists the Jira issues pinned to the page and how many are flagged.

See [docs/architecture.md](docs/architecture.md) for the design and its known limits.

## Status

Production and development are separate Forge environments with their own version numbers. Production is what the installation link installs.

**Tested by hand on real sites (16 December 2026):**

| Where | Version | What was checked |
|---|---|---|
| New, empty site (a new account, free Jira and Confluence) | production 2.0.0 | Install from the link; sample page (including the no-space message); the three sample steps (no flag, no flag, Refunds only); overview; byline; a hand edit flagged by the page event without Check now; Remove pin |
| The team's main site, which has Rovo | production 2.0.0 | Install from the link; sample flow; **Ask the SpecPin agent** gave the same result as the panel |
| The team's main site | development 3.1.0 to 4.0.0 | Edits outside pinned sections, bold-only and empty-line edits give no flag; text edits flag; Acknowledge, Re-pin, Check now |

**Automated:** 470 tests, including the 12 engine acceptance cases (12 of 12 pass).

**Not built:** a before and after text view. **Not tested on a real site:** a second user without access to the page, Change page or sections, a user who cannot create pages, a trashed page. Known limits are in [docs/judge-guide.md](docs/judge-guide.md#7-known-limits).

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

Licensed under the [Apache License 2.0](LICENSE). Copyright 2026 PxA Labs; see [NOTICE](NOTICE).
