# SpecPin Forge app

The Forge app itself. Project documentation lives in the repository root and in `docs/`.

- Setup, deploy and troubleshooting: [../docs/development.md](../docs/development.md)
- Design: [../docs/architecture.md](../docs/architecture.md)
- Tests: [../docs/testing.md](../docs/testing.md)
- Trying the app: [../docs/judge-guide.md](../docs/judge-guide.md)
- Stage 4 contract: [../docs/contracts/stage-4.md](../docs/contracts/stage-4.md)

## Layout

| Path | Contents |
|---|---|
| `manifest.yml` | Modules, scopes and product compatibility |
| `src/index.js` | Entry point that exports the three function handlers (resolver, page trigger, agent action) |
| `src/engine/` | The comparison engine. Finished; do not edit |
| `src/core/` | Plain JavaScript app logic. No Forge imports. Tested with fakes. Stage 4 adds `sample-doc.js` (the sample page as data), `sample-store.js` (the register of pages SpecPin created), `sample-service.js` (create the sample, run a step), `confluence-write.js` (request builders for page writes) and `agent-facts.js` (what the agent returns) |
| `src/adapters/` | The only files that import `@forge/*`: storage, Confluence and Jira clients, resolvers, trigger. Stage 4 adds `confluence-writer.js` (the only file that writes to Confluence) and `agent-action.js` (the Rovo action) |
| `src/frontend/` | UI Kit screens: `panel/`, `byline/`, `overview/`, `shared/`. Stage 4 adds `SampleOffer.jsx`, `SampleGuide.jsx` and `AgentButton.jsx` to `panel/` |
| `test/unit/`, `test/app/`, `test/acceptance/` | Engine unit tests and the integration test; app tests (`pins/`, `detect/`, `ui/`, and in stage 4 `sample/` and `agent/`); the 12 acceptance cases |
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
