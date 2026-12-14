# SpecPin

A Forge app for Jira and Confluence, built for Codegeist 2026 (category: Apps for Software Teams).

SpecPin records which version and sections of a Confluence spec page each Jira issue was built against. When the page changes, it compares the page section by section and flags only the issues that rely on a changed section, with the before and after text.

## Status

Day-1 technical checks passed on 15 December 2026:

- One Forge app receives the Confluence `avi:confluence:updated:page` event and writes to a Jira issue.
- Older page versions can be fetched through the Confluence v2 REST API in both `storage` and `atlas_doc_format`.

The code in `specpin/src/spike.js` is the temporary test code for those checks. The real app is not built yet.

## Layout

| Path | Contents |
|---|---|
| `specpin/` | The Forge app (manifest, backend functions, UI Kit frontend) |
| `docs/research/` | Idea research: ranked ideas, prior work, Forge capability notes |
| `docs/hackathon/` | Judging rubric |
| `docs/team-brief/` | One-page idea brief for the team |

## Working on the app

Forge supports Node.js 22 or 24.

```sh
cd specpin
npm install
forge lint
forge deploy -e development
```

Each developer needs their own `forge login` and must be added as a contributor to the app in the Atlassian developer console. Never commit API tokens.
