# SpecPin Forge app

The Forge app itself. Project documentation lives in the repository root and in `docs/`.

- Setup, deploy and troubleshooting: [../docs/development.md](../docs/development.md)
- Design: [../docs/architecture.md](../docs/architecture.md)
- Tests: [../docs/testing.md](../docs/testing.md)

## Layout

| Path | Contents |
|---|---|
| `manifest.yml` | Modules, scopes and product compatibility |
| `src/index.js` | Entry point that exports the two function handlers |
| `src/engine/` | The comparison engine. Finished; do not edit |
| `src/core/` | Plain JavaScript app logic. No Forge imports. Tested with fakes |
| `src/adapters/` | The only files that import `@forge/*`: storage, Confluence and Jira clients, resolvers, trigger |
| `src/frontend/` | UI Kit screens: `panel/`, `byline/`, `overview/`, `shared/` |
| `test/unit/`, `test/app/`, `test/acceptance/` | Engine unit tests and the integration test; app slice tests; the 12 acceptance cases |
| `AGENTS.md` | Forge's own guidance for AI coding assistants working in this folder |

## Commands

```sh
npm install
SPECPIN_STRICT=1 npm test
npm run lint
forge lint
forge deploy -e development
forge logs -e development --since 15m
```
