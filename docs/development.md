# Development guide

> **Status (stage 3):** the app code is written and passes its tests on fakes. It has **not** been deployed or installed on a real site, so the "Checking that the app works" steps below have not been done yet. The first deploy is a team action: see [First deploy](#first-deploy).

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Node.js | 22.x or 24.x | The Forge CLI warns on other versions and is not guaranteed to work |
| Forge CLI | 16.x | `npm install -g @forge/cli` |
| Atlassian account | Free | Needed for `forge login` |
| Git | Any recent | |

If your default Node.js is a different version, put a supported one first on your path for the current shell. With Homebrew on macOS:

```sh
brew install node@24
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
```

## First-time setup

1. **Create an API token** at <https://id.atlassian.com/manage-profile/security/api-tokens>. Treat it like a password.
2. **Log in** from an interactive terminal:

   ```sh
   forge login
   ```

   The CLI stores the token in your system keychain. Do not put it in a file, an environment file in the repository, or a chat.
3. **Get access to the app.** Ask the app owner to add you as a contributor in the Atlassian developer console (app > Manage > Contributors).
4. **Provision a development site** (one per account, with Jira, Confluence and Rovo):

   ```sh
   forge site provision
   ```

   Use this site and not a standard Cloud trial: Rovo may be missing on trials. Provisioning takes several minutes and sends a burst of notification emails while demo data is created.
5. **Install dependencies:**

   ```sh
   cd specpin
   npm install
   ```

## Everyday commands

Run all Forge commands from `specpin/`.

### Tests and lint (no Atlassian site needed)

| Task | Command |
|---|---|
| All tests: unit, integration, app slices and the acceptance suite | `SPECPIN_STRICT=1 npm test` |
| Unit and integration tests only | `npm run test:unit` |
| Acceptance suite only | `npm run test:acceptance` |
| One folder of app tests | `node --test "test/app/detect/*.test.js"` (a glob: a bare folder name fails on Node 24) |
| Code lint | `npm run lint` |

`SPECPIN_STRICT=1` makes an unimplemented engine fail instead of being marked `todo`. Use it before every pull request.

### Forge commands

| Task | Command |
|---|---|
| Check manifest and code | `forge lint` |
| Deploy to development | `forge deploy -e development` |
| First install on your site (Jira, the required product) | `forge install --demo-site -p jira -e development` |
| Then install into Confluence | `forge install --demo-site -p confluence -e development` |
| Apply new scopes after a manifest change | `forge install --upgrade -e development` |
| Read logs | `forge logs -e development --since 15m` |
| List installations | `forge install list` |

### First deploy of stage 3 (done)

The stage 3 app was deployed and verified on the team's development site on 15 December 2026. The notes below are from that first deploy. The manifest added the scope `storage:app` and removes `write:jira-work`, so `forge lint` reports (verbatim): `This deployment triggers a major version upgrade in the default environment because: Change due to scope modification` (rule `MAJOR_VERSION_RULE`). That is expected. A person on the team, not an agent, should:

1. Run `forge lint` and `forge deploy -e development`.
2. Run `forge install --upgrade -e development` for Jira, then again for Confluence.
3. Work through the numbered checks in section 18 of [`docs/contracts/stage-3-app.md`](contracts/stage-3-app.md). Checks 1 to 3 can stop the design, so do them first.
4. Re-add the SpecPin panel to test issues: the module keys were renamed (`specpin-hello-world-issue-panel` to `specpin-issue-panel`), so panels added earlier are tied to the old key.

In the `development` environment the trigger writes an `[specpin] adf-inventory` log line for each checked page. It lists node and attribute names only, never page text. Compare it with section 5.3 of the engine contract.

### First deploy of stage 4

Not done yet. Stage 4 adds two scopes (`write:page:confluence`, `read:space:confluence`) and a Rovo agent, so the deploy is another major version and `forge install --upgrade -e development` is needed in **both** Jira and Confluence. A person on the team, not an agent, runs it. Do not run `forge deploy` to production before checks 1 and 2.

1. `forge lint`. Expect no error, no warning and one approval notice about the major version upgrade.
2. `forge deploy -e development`. Read the eligibility line it prints, then run `forge eligibility -e development`. **If the app is no longer eligible for "Runs on Atlassian", stop.** The agent is the cheapest thing to remove ([`contracts/stage-4.md`](contracts/stage-4.md) check 1).
3. Install the upgrade in both products.
4. Run the other checks in section 15 of [`contracts/stage-4.md`](contracts/stage-4.md) and the click-through items 19 to 28 in [`testing.md`](testing.md).

The sample step buttons make an edit and then check the page directly, so the result does not depend on when the page event arrives. Whether an edit made by SpecPin as a user counts as `selfGenerated` is not known: check the `page-check` log line after a step.

### Working on the screens

The three screens are in `specpin/src/frontend/` (`panel/`, `byline/`, `overview/`). They only draw what `shared/view-model.js` returns, so put every decision (text, colour, when a button shows) in that file and test it in `test/app/ui/`. Run just those tests with `node --test "test/app/ui/*.test.js"`. Use only components exported by the installed `@forge/react`; check `node_modules/@forge/react/out/components/ui-kit-components.d.ts` before using a new one. Then follow the click-through list in `docs/testing.md`.

Code-only changes take effect after `forge deploy`. Changes to scopes also need `forge install --upgrade`.

## Environments

| Environment | Use |
|---|---|
| `development` | Day-to-day work. Each contributor deploys here against their own site. |
| `staging` | Not used yet. |
| `production` | Required before the app can be shared with an installation link. Deploy only from `main`. |

## Checking that the app works

Only after the first deploy and install above.

1. Pin a Jira issue to two sections of a regular Confluence page in the SpecPin panel.
2. Edit a pinned section on the page and click **Update**. A draft or a live doc does not send the event.
3. Run `forge logs -e development --since 10m`. Allow up to 3 minutes for the event. A `[specpin] page-check` line with `"pins":1` or more means the Confluence-side function can read what the Jira panel wrote (first deploy check 1).
4. Reload the issue. The panel should show the flag on the edited section. **Check now** finds a change even if the event never arrived.
5. Open SpecPin from the Jira Apps menu for the list of flagged issues, and the SpecPin item in the page byline for the issues pinned to a page.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `forge login` reports missing inputs | It was run from a non-interactive shell | Run it in a normal terminal window |
| "You are not currently a member of a Developer Space" | The account has no Developer Space | Ask the app owner to add you, or create one with `forge developer-spaces create` |
| Lint error: `ignoreSelf` works only with Jira events | The filter was added to a Confluence trigger | Remove the filter and check `event.selfGenerated` in code |
| Jira search returns 400 "Unbounded JQL queries are not allowed" | The JQL has no restriction | Add one, for example `created >= -30d` or a project clause |
| Deploy reports a major version upgrade | New scope, or a module such as `webtrigger` that changes the app's trust status | Confirm it is intended; discuss before merging |
| No logs after editing a page | The edit was not published, or the page is a live doc | Publish the edit on a regular page; check the page version increased |
| SpecPin panel not visible on an issue | Panels may need adding from the issue's apps menu. After the module key rename, old panels are gone | Add the panel again, or use the Apps menu entry |
| Panel says "This action is not available here" (`WRONG_CONTEXT`) | The resolver did not get the context it expects, for example in the byline | Check the context fields in section 8.4 of the stage 3 spec |

## Security and data handling

- Use only seeded or invented data on development sites. Do not load real personal or customer data.
- Do not log page bodies or issue contents in full. Log ids, sizes and short previews.
- Strip email addresses and tokens from logs before pasting them into issues or chats.
