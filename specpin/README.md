# SpecPin Forge app

The Forge app itself. Project documentation lives in the repository root and in `docs/`.

- Setup, deploy and troubleshooting: [../docs/development.md](../docs/development.md)
- Design: [../docs/architecture.md](../docs/architecture.md)
- Tests: [../docs/testing.md](../docs/testing.md)

## Layout

| Path | Contents |
|---|---|
| `manifest.yml` | Modules, scopes and product compatibility |
| `src/index.js` | Entry point that exports the function handlers |
| `src/resolvers/` | Backend functions called from the UI |
| `src/frontend/` | UI Kit components |
| `src/spike.js` | Temporary day-1 check code; to be removed |
| `AGENTS.md` | Forge's own guidance for AI coding assistants working in this folder |

## Commands

```sh
npm install
forge lint
forge deploy -e development
forge logs -e development --since 15m
```
