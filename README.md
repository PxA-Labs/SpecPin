<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="media/logo/final/specpin-logo-dark.png">
    <img src="media/logo/final/specpin-logo-light.png" alt="SpecPin. A PxA Labs project" width="520">
  </picture>
</p>

<p align="center">
  <b>Know when the spec you are building from has changed.</b><br>
  An Atlassian Forge app that pins a Jira issue to the sections of a Confluence page it depends on,
  and flags the issue only when one of those sections changes.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue" alt="License: Apache-2.0"></a>
  <a href="https://developer.atlassian.com/platform/forge/"><img src="https://img.shields.io/badge/built%20on-Atlassian%20Forge-0052CC?logo=atlassian&logoColor=white" alt="Built on Atlassian Forge"></a>
  <img src="https://img.shields.io/badge/runtime-nodejs24.x-5FA04E?logo=nodedotjs&logoColor=white" alt="Runtime: nodejs24.x">
  <img src="https://img.shields.io/badge/tests-470%20passing-2ea44f" alt="470 tests passing">
  <img src="https://img.shields.io/badge/acceptance-12%2F12-2ea44f" alt="Acceptance suite: 12 of 12">
  <br>
  <img src="https://img.shields.io/badge/Jira-issue%20panel%20%C2%B7%20overview-0052CC?logo=jira&logoColor=white" alt="Jira: issue panel and overview page">
  <img src="https://img.shields.io/badge/Confluence-byline%20item-172B4D?logo=confluence&logoColor=white" alt="Confluence: byline item">
  <img src="https://img.shields.io/badge/Rovo-agent-6554C0" alt="Rovo agent">
  <img src="https://img.shields.io/badge/Runs%20on%20Atlassian-eligible-00875A" alt="Runs on Atlassian: eligible">
  <img src="https://img.shields.io/badge/comparison-deterministic%2C%20no%20LLM-0b0b0c" alt="Deterministic comparison, no LLM">
  <br>
  <a href="https://codegeist2026.devpost.com"><img src="https://img.shields.io/badge/Codegeist%202026-Apps%20for%20Software%20Teams-ff4b0a" alt="Codegeist 2026: Apps for Software Teams"></a>
  <a href="https://github.com/PxA-Labs"><img src="https://img.shields.io/badge/by-PxA%20Labs-111316" alt="By PxA Labs"></a>
  <a href="https://youtu.be/fU-qbTllcAo"><img src="https://img.shields.io/badge/YouTube-Watch%20the%20demo-FF0000?logo=youtube&logoColor=white" alt="Watch the demo on YouTube"></a>
</p>

<p align="center">
  <a href="https://youtu.be/fU-qbTllcAo"><img src="https://img.youtube.com/vi/fU-qbTllcAo/maxresdefault.jpg" alt="SpecPin demo video (3 min) on YouTube" width="720"></a>
  <br><sub>Demo video, 3 min: <a href="https://youtu.be/fU-qbTllcAo">youtu.be/fU-qbTllcAo</a></sub>
</p>

<p align="center">
  <a href="https://developer.atlassian.com/console/install/5c3b141a-cb0b-4bb1-9a4f-5dfd6583aa2c?signature=AYABeCRu1m1tnL8Ab%2F19OF1wdikAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBlTijy%2F3EwsWVvsLwzrNB%2FgAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLNYRnQAbD%2B%2Fx%2B2dMgIBEIA7rjzYxLRwcmCJE6eFL3qOlHuNSqeLeC9viHhV8SBnfeZzc3c7yAdY4Lcce6N5VIQaVOAZtYNTdVojkDcAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgH4hIOGsKIeHTp72TmTiJhzAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMseqT96KXPI7vAPq7AgEQgDt2pVJFTtwbwW%2FnyRLnlKnWERaTiYJLhDvYoqDEn16Y6AGQwiEzRJbIKUngTuCIDlgr8vljDljGm3ao%2BQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAc8G0CFmN%2FFvsXvdJeLigZkAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAztFolamSoQEu3gWb4CARCAO3X3JSMnaMNMmfCsLy%2F4T0xlhsAYkkUa1KixJvKHXfontJsEWZSBJWMF26m0Q%2BZl9VqXpv2KXat4BOE6AgAAAAAMAAAQAAAAAAAAAAAAAAAAAO3ludHZ9vxAKkxkmWPq7EP%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADILYm3muDhck5z1bByKBotauGvzj%2Bj0wxLOTDjZfVNXXIbsusAsbRAI6WBEp64KO9iuHfs4TTmFNCqbkqay8PdQ%2FBU%3D&product=jira&product=confluence"><b>Install SpecPin</b></a> ·
  <a href="https://youtu.be/fU-qbTllcAo"><b>Demo video</b></a> ·
  <a href="docs/judge-guide.md"><b>Judge guide</b></a> ·
  <a href="#quick-start"><b>Quick start</b></a> ·
  <a href="docs/architecture.md"><b>Architecture</b></a> ·
  <a href="docs/privacy.md"><b>Privacy</b></a> ·
  <a href="SECURITY.md"><b>Security</b></a>
</p>

> **Status:** feature-complete and deployed to production (version 2.1.0). Installed from the installation link on
> a new, empty site and tested end to end on 16 December 2026. See [Status](#status).

## Contents

- [The problem](#the-problem)
- [How it works](#how-it-works)
- [Where it appears](#where-it-appears)
- [Status](#status)
- [Quick start](#quick-start)
- [Privacy and security](#privacy-and-security)
- [Repository layout](#repository-layout)
- [Documentation](#documentation)
- [Team](#team)
- [Contributing](#contributing)
- [Licence](#licence)

## The problem

Acceptance criteria often live on a Confluence page that a Jira issue links to. When someone edits that page
mid-sprint, the person doing the work has two options today:

- watch the whole page and be notified about every edit, relevant or not, or
- watch nothing and find out at review or QA.

Jira does not know which version of the page an issue was built against, so a spec change reaches either everyone or
no one.

## How it works

```
Pin ─► page updated ─► split into sections at headings ─► strip formatting ─► SHA-256 ─► compare with the pin
                                                                                              │
                         unchanged: nothing happens ◄─────────────────────────────────────────┤
                         changed: flag only the issues pinned to that section ◄───────────────┘
```

1. **Pin.** In the Jira issue panel, pin the issue to one or more sections of a Confluence page at its current version.
2. **Detect.** When the page is updated, SpecPin fetches the new version, splits it into sections at headings, and
   compares each section with the pinned one. The comparison is deterministic code, not an LLM
   ([ADR 0002](docs/decisions/0002-deterministic-comparison-no-llm.md)).
3. **Flag.** Only issues pinned to a changed section are flagged. Formatting-only edits flag nothing.
4. **Resolve.** The issue shows which pinned sections changed, with two actions: *Acknowledge* (keep working against
   the old version) or *Re-pin* (accept the new version). SpecPin says that text changed, not what changed: it stores
   section heading titles and hashes, not the page body text. A before and after view is planned, not built.
5. **Inform the author.** On the Confluence page, a byline item lists the Jira issues pinned to the page and how many
   are flagged.

See [docs/architecture.md](docs/architecture.md) for the design and its known limits.

## Where it appears

| Surface | Forge module | What it does |
|---|---|---|
| Jira issue | `jira:issuePanel` | Pin sections, see which pinned sections changed, Acknowledge or Re-pin, Check now, try a sample page |
| Jira Apps menu | `jira:globalPage` | Overview of the flagged issues across the site |
| Confluence page | `confluence:contentBylineItem` | Lists the issues pinned to the page and how many are flagged |
| Rovo | `rovo:agent` | Answers whether an issue's pinned sections have changed, through one read-only action |
| Background | `trigger` on page updates | Re-checks pinned sections when a page changes |

## Status

Production and development are separate Forge environments with their own version numbers. Production is what the
installation link installs.

**Tested by hand on real sites (16 December 2026):**

| Where | Version | What was checked |
|---|---|---|
| New, empty site (a new account, free Jira and Confluence) | production 2.0.0 | Install from the link; sample page (including the no-space message); the three sample steps (no flag, no flag, Refunds only); overview; byline; a hand edit flagged by the page event without Check now; Remove pin |
| The team's main site, which has Rovo | production 2.0.0 | Install from the link; sample flow; **Ask the SpecPin agent** gave the same result as the panel |
| The team's main site | development 3.1.0 to 4.0.0 | Edits outside pinned sections, bold-only and empty-line edits give no flag; text edits flag; Acknowledge, Re-pin, Check now |

**Automated:** 470 tests, including the 12 engine acceptance cases (12 of 12 pass). Run them with `npm test` in
`specpin/`; see [docs/testing.md](docs/testing.md).

**Not built:** a before and after text view. **Not tested on a real site:** a second user without access to the page,
Change page or sections, a user who cannot create pages, a trashed page. Known limits are in
[docs/judge-guide.md](docs/judge-guide.md#7-known-limits).

## Quick start

**To try the app,** install it on a Jira and Confluence Cloud site from the
**[installation link](https://developer.atlassian.com/console/install/5c3b141a-cb0b-4bb1-9a4f-5dfd6583aa2c?signature=AYABeCRu1m1tnL8Ab%2F19OF1wdikAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBlTijy%2F3EwsWVvsLwzrNB%2FgAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLNYRnQAbD%2B%2Fx%2B2dMgIBEIA7rjzYxLRwcmCJE6eFL3qOlHuNSqeLeC9viHhV8SBnfeZzc3c7yAdY4Lcce6N5VIQaVOAZtYNTdVojkDcAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgH4hIOGsKIeHTp72TmTiJhzAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMseqT96KXPI7vAPq7AgEQgDt2pVJFTtwbwW%2FnyRLnlKnWERaTiYJLhDvYoqDEn16Y6AGQwiEzRJbIKUngTuCIDlgr8vljDljGm3ao%2BQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAc8G0CFmN%2FFvsXvdJeLigZkAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAztFolamSoQEu3gWb4CARCAO3X3JSMnaMNMmfCsLy%2F4T0xlhsAYkkUa1KixJvKHXfontJsEWZSBJWMF26m0Q%2BZl9VqXpv2KXat4BOE6AgAAAAAMAAAQAAAAAAAAAAAAAAAAAO3ludHZ9vxAKkxkmWPq7EP%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADILYm3muDhck5z1bByKBotauGvzj%2Bj0wxLOTDjZfVNXXIbsusAsbRAI6WBEp64KO9iuHfs4TTmFNCqbkqay8PdQ%2FBU%3D&product=jira&product=confluence)** (tick **Confluence** as well as Jira when you install), then follow the two-minute
walkthrough in the [judge guide](docs/judge-guide.md). Install steps and troubleshooting are in
[section 2 of the guide](docs/judge-guide.md#2-install).

**To develop it,** you need Node.js 22 or 24 and the
[Forge CLI](https://developer.atlassian.com/platform/forge/cli-reference/). Full instructions are in
[docs/development.md](docs/development.md).

```sh
cd specpin
npm install
npm test
forge lint
forge deploy -e development
forge install --upgrade -e development
```

## Privacy and security

- **Runs on Atlassian:** no web trigger, no external network permission, no remote backend.
- **Hashes, not text:** SpecPin stores heading titles, positions and SHA-256 hashes, never page or issue body text
  ([ADR 0004](docs/decisions/0004-store-hashes-not-page-text.md)).
- **Acts as you:** the panel, overview, byline and agent read pages and issues with the signed-in user's permissions.
- **No delete scope:** the write scope is used only on the sample page SpecPin creates.

Details are in the [privacy policy](docs/privacy.md). To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Repository layout

| Path | Contents |
|---|---|
| `specpin/` | The Forge app: manifest, backend functions, UI Kit frontend, tests |
| `docs/architecture.md` | Components, data flow, data model, limits |
| `docs/development.md` | Environment setup, deploy, install, logs, troubleshooting |
| `docs/testing.md` | Test strategy and the acceptance suite |
| `docs/decisions/` | Architecture decision records |
| `docs/judge-guide.md` | Install, a two-minute walkthrough, what each screen means, limits |
| `docs/privacy.md` | What SpecPin stores, reads and writes |
| `docs/demo-outline.md` | Facts to show in a demo video |
| `docs/contracts/` | Contracts for each stage |
| `docs/submission-checklist.md` | What the hackathon submission requires |
| `docs/research/` | Idea research: ranked ideas, prior work, Forge capability notes |
| `docs/hackathon/` | Judging rubric |
| `media/logo/` | The SpecPin logo |

## Documentation

[Judge guide](docs/judge-guide.md) · [Architecture](docs/architecture.md) · [Development](docs/development.md) ·
[Testing](docs/testing.md) · [Privacy](docs/privacy.md) · [Decisions](docs/decisions/) ·
[Contributing](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md)

## Team

SpecPin is built by [PxA Labs](https://github.com/PxA-Labs) for [Codegeist 2026](https://codegeist2026.devpost.com)
in the *Apps for Software Teams* category:

- Purvansh Joshi
- Archit Mittal
- Aviral Mittal
- Anubhav Kiroula

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. In short: branch from `main`, write tests first
for comparison logic, keep pull requests small, and never commit credentials. Everyone taking part is expected to
follow the [code of conduct](CODE_OF_CONDUCT.md).

## Licence

Licensed under the [Apache License 2.0](LICENSE). Copyright 2026 PxA Labs; see [NOTICE](NOTICE).
