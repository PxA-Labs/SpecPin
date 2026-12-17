# Security policy

## Reporting a vulnerability

Please **do not open a public issue** for a security problem. Report it privately through this repository's
**Security** tab → **Report a vulnerability** (GitHub private vulnerability reporting). Only the maintainers can see
the report.

If that button is not shown, open an issue titled "Security contact request" **without any details**, and a
maintainer will reply with a private way to send the report.

Please include what you found, the steps to reproduce it on a Jira and Confluence site, and its impact. We aim to
acknowledge a report within 5 days and to share a plan for a fix within 14 days.

## What is in scope

| Area | Examples |
|---|---|
| Access control | Pinning, reading or learning about a Confluence page or Jira issue that the signed-in user cannot open; seeing pins, flags or page titles in the panel, the overview page, the byline item or the Rovo agent without the matching permission |
| Stored data | Page body text or issue text written to Forge storage or to logs, contrary to [ADR 0004](docs/decisions/0004-store-hashes-not-page-text.md) and the [privacy policy](docs/privacy.md) |
| Write access | Using the sample actions (`write:page:confluence`) to create or change any page other than the sample page SpecPin created |
| Detection | A crafted page or edit that changes a pinned section's text without SpecPin flagging the issue, beyond the limits listed in the [judge guide](docs/judge-guide.md#7-known-limits) |
| Rovo agent | A prompt that makes the SpecPin agent reveal data the user cannot see or act outside its read-only actions |

Out of scope: problems in Jira, Confluence, Rovo or the Forge platform itself (report those to
[Atlassian](https://www.atlassian.com/trust/security/report-a-vulnerability)), and denial of service against a site.

## How SpecPin limits its exposure

- **Runs on Atlassian.** The app has no web trigger, no external network permission and no remote backend. All data
  stays in Forge storage for the site where it is installed.
- **Hashes, not text.** For each pinned section SpecPin stores heading titles, a position and a SHA-256 hash. Page and
  issue text is used only in memory during a check.
- **Acts as the user.** Panel, overview, byline and agent requests read Confluence and Jira with the signed-in
  user's permissions. Only the page-updated trigger reads as the app, and it stores no text.
- **Least scopes.** The scopes and the reason for each are listed in [`specpin/manifest.yml`](specpin/manifest.yml)
  and the [judge guide](docs/judge-guide.md#6-what-the-app-asks-permission-for-and-why). There is no delete scope.

## Supported versions

| Version | Supported |
|---|---|
| Production, major version 2 (`main`) | yes |
| Development builds | no |

## Secrets

Never commit tokens or credentials. Forge credentials live in the system keychain through `forge login`; the app
itself needs no API token. If you spot a leaked secret in this repository or its history, report it privately as
above.
