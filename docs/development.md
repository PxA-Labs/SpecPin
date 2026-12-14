# Development guide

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

| Task | Command |
|---|---|
| Check manifest and code | `forge lint` |
| Deploy to development | `forge deploy -e development` |
| First install on your site (Jira, the required product) | `forge install --demo-site -p jira -e development` |
| Then install into Confluence | `forge install --demo-site -p confluence -e development` |
| Apply new scopes after a manifest change | `forge install --upgrade -e development` |
| Read logs | `forge logs -e development --since 15m` |
| List installations | `forge install list` |

Code-only changes take effect after `forge deploy`. Changes to scopes also need `forge install --upgrade`.

## Environments

| Environment | Use |
|---|---|
| `development` | Day-to-day work. Each contributor deploys here against their own site. |
| `staging` | Not used yet. |
| `production` | Required before the app can be shared with an installation link. Deploy only from `main`. |

## Checking that the app works

1. Open your site and edit a regular Confluence page, then click **Update**. A draft or a live doc does not send the event.
2. Run `forge logs -e development --since 10m`. Allow up to 3 minutes for the event.
3. Open a Jira issue and look for the SpecPin panel, or open SpecPin from the Apps menu.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `forge login` reports missing inputs | It was run from a non-interactive shell | Run it in a normal terminal window |
| "You are not currently a member of a Developer Space" | The account has no Developer Space | Ask the app owner to add you, or create one with `forge developer-spaces create` |
| Lint error: `ignoreSelf` works only with Jira events | The filter was added to a Confluence trigger | Remove the filter and check `event.selfGenerated` in code |
| Jira search returns 400 "Unbounded JQL queries are not allowed" | The JQL has no restriction | Add one, for example `created >= -30d` or a project clause |
| Deploy reports a major version upgrade | New scope, or a module such as `webtrigger` that changes the app's trust status | Confirm it is intended; discuss before merging |
| No logs after editing a page | The edit was not published, or the page is a live doc | Publish the edit on a regular page; check the page version increased |
| SpecPin panel not visible on an issue | Panels may need adding from the issue's apps menu | Use the Apps menu entry instead |

## Security and data handling

- Use only seeded or invented data on development sites. Do not load real personal or customer data.
- Do not log page bodies or issue contents in full. Log ids, sizes and short previews.
- Strip email addresses and tokens from logs before pasting them into issues or chats.
