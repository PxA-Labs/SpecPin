# Contributing to SpecPin

This is a small team project with a fixed deadline (22 December 2026, 12:00 pm Pacific). The rules below exist to keep `main` deployable at all times.

## Ground rules

- `main` must always lint, pass its tests and deploy. Do not push directly to `main`; open a pull request.
- Every pull request is reviewed by one other team member before merging.
- Never commit API tokens, passwords, `.env` files or real customer data. Forge credentials live in your system keychain through `forge login`.
- You must be able to explain any code you merge, including code written with AI assistance. The submission must be the team's own work.

## Workflow

1. Create a branch from `main`:

   | Prefix | Use for |
   |---|---|
   | `feat/` | New behaviour |
   | `fix/` | Bug fixes |
   | `docs/` | Documentation only |
   | `test/` | Tests only |
   | `chore/` | Tooling, dependencies, cleanup |

2. Make small, focused commits. Write the subject line in the imperative mood, 72 characters or fewer ("Add section splitter for heading paths"). Use the body to explain why.
3. Before pushing, run from `specpin/`:

   ```sh
   npm test        # once the test runner is added
   npm run lint
   forge lint
   ```

4. Open a pull request using the template. Link the task it completes and describe how you tested it.
5. Merge with *Squash and merge* once approved and checks pass. Delete the branch.

## Tests come first for comparison logic

The section splitter, normaliser and comparison are the core of the app and are pure functions. For any change to them:

1. Add or update the expected result in the acceptance suite (see [docs/testing.md](docs/testing.md)) **before** changing the code.
2. Do not change an expected result to make a failing test pass unless the team agrees the expectation was wrong, and say so in the pull request.

## Code style

- Plain, idiomatic JavaScript. No TypeScript in this project.
- UI uses Forge UI Kit components from `@forge/react` only. Standard HTML elements and third-party React components do not render in UI Kit.
- Comment generously: a reader with intermediate JavaScript and little Forge experience should be able to follow each file.
- Prefer `asUser()` for product API calls made on behalf of a user. Where `asApp()` is needed in a user context, check permissions explicitly.
- Request the smallest set of scopes that works. A new scope is a major version change and needs `forge install --upgrade`.
- Keep product-specific code (Forge API calls) out of the comparison engine so it stays unit-testable.

## Changing the manifest

Changes to `specpin/manifest.yml` affect every installation. In the pull request, state:

- which modules or scopes changed and why,
- whether the change causes a major version upgrade (`forge lint` reports this),
- that you redeployed and re-installed on the development site and it still works.

Do not add a `webtrigger` module without team agreement: it creates a public URL and removes the app's *Runs on Atlassian* eligibility.

## Reporting a problem

Open a GitHub issue with: what you did, what you expected, what happened, and the relevant lines from `forge logs`. Remove email addresses and tokens from anything you paste.
