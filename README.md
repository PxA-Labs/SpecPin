# SpecPin

**Know when the spec you are building from has changed.**

SpecPin is an Atlassian Forge app for Jira and Confluence. It records which version and which sections of a Confluence page a Jira issue was built against. When the page changes, SpecPin compares it section by section and flags only the issues that rely on a changed section, showing the text before and after.

Built for [Codegeist 2026](https://codegeist2026.devpost.com) in the *Apps for Software Teams* category.

> **Status: early development.** The two day-1 technical checks have passed (see [Status](#status)). The comparison engine and user interface are not built yet. Sections below marked *planned* describe the intended design, not shipped behaviour.

## The problem

Acceptance criteria often live on a Confluence page that a Jira issue links to. When someone edits that page mid-sprint, the person doing the work has two options today:

- watch the whole page and be notified about every edit, relevant or not, or
- watch nothing and find out at review or QA.

Jira does not know which version of the page an issue was built against, so a spec change reaches either everyone or no one.

## How it works (planned)

1. **Pin.** In the Jira issue panel, pin the issue to a linked Confluence page at its current version, optionally choosing the sections the issue relies on.
2. **Detect.** When the page is updated, SpecPin fetches the new version, splits it into sections at headings, and compares each section with the pinned one. The comparison is deterministic code, not an LLM.
3. **Flag.** Only issues pinned to a changed section are flagged. Formatting-only edits flag nothing.
4. **Resolve.** The issue shows the before and after text with two actions: *Acknowledge* (keep working against the old text) or *Re-pin* (accept the new version).
5. **Inform the author.** On the Confluence page, a byline item shows how many in-progress issues an edit affected.

See [docs/architecture.md](docs/architecture.md) for the design and its known limits.

## Status

| Item | State |
|---|---|
| Forge app registered; Jira required, Confluence optional | Done |
| Check A: one app receives `avi:confluence:updated:page` and writes to a Jira issue | Passed, 15 Dec 2026 |
| Check B: older page versions can be fetched (`storage` and `atlas_doc_format`) | Passed, 15 Dec 2026 |
| Section splitter, normaliser and comparison with unit tests | Done: 12 of 12 acceptance cases |
| Pin storage, detection, issue panel, byline item, overview page | Written and unit-tested on fakes. **Not deployed or run on a real site** |
| Sample data | Not started |
| Rovo agent with one read-only action | Not started |

The day-1 test code (`spike.js`) has been removed. The two checks above were run with it before it was deleted.

## Repository layout

| Path | Contents |
|---|---|
| `specpin/` | The Forge app: manifest, backend functions, UI Kit frontend |
| `docs/architecture.md` | Components, data flow, data model, limits |
| `docs/development.md` | Environment setup, deploy, install, logs, troubleshooting |
| `docs/testing.md` | Test strategy and the acceptance suite |
| `docs/decisions/` | Architecture decision records |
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
