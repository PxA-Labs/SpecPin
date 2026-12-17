# Judge guide

> **State of this guide.** On 16 December 2026 the team followed this guide on a new, empty site (a new account, Jira and Confluence on the free plan), installed from the installation link. Everything in sections 2 and 3, the byline, the overview, a hand edit picked up by the page event, and Remove pin gave the expected results. That site had no Rovo; the agent was then tested on a production install on the team's main site, which has Rovo. Details are in [section 8](#8-what-the-team-has-verified).

SpecPin is a Forge app. You pin a Jira issue to sections of a Confluence page. When the page is edited, SpecPin flags the issue only if the meaning of a pinned section changed.

## 1. What you need

- A site with Jira and Confluence where you are a site admin.
- One Jira issue that you can edit.
- One Confluence space where you can add pages. A personal space is enough.
- Rovo on the site, only if you want to try the agent.

## 2. Install

1. Make sure Confluence is fully set up on the site first. If you added Confluence a moment ago, wait until a Confluence page opens; installing before that fails for Confluence.
2. Open the installation link: **[Install SpecPin](https://developer.atlassian.com/console/install/5c3b141a-cb0b-4bb1-9a4f-5dfd6583aa2c?signature=AYABeCRu1m1tnL8Ab%2F19OF1wdikAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBlTijy%2F3EwsWVvsLwzrNB%2FgAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLNYRnQAbD%2B%2Fx%2B2dMgIBEIA7rjzYxLRwcmCJE6eFL3qOlHuNSqeLeC9viHhV8SBnfeZzc3c7yAdY4Lcce6N5VIQaVOAZtYNTdVojkDcAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgH4hIOGsKIeHTp72TmTiJhzAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMseqT96KXPI7vAPq7AgEQgDt2pVJFTtwbwW%2FnyRLnlKnWERaTiYJLhDvYoqDEn16Y6AGQwiEzRJbIKUngTuCIDlgr8vljDljGm3ao%2BQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAc8G0CFmN%2FFvsXvdJeLigZkAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAztFolamSoQEu3gWb4CARCAO3X3JSMnaMNMmfCsLy%2F4T0xlhsAYkkUa1KixJvKHXfontJsEWZSBJWMF26m0Q%2BZl9VqXpv2KXat4BOE6AgAAAAAMAAAQAAAAAAAAAAAAAAAAAO3ludHZ9vxAKkxkmWPq7EP%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADILYm3muDhck5z1bByKBotauGvzj%2Bj0wxLOTDjZfVNXXIbsusAsbRAI6WBEp64KO9iuHfs4TTmFNCqbkqay8PdQ%2FBU%3D&product=jira&product=confluence)**.
3. Click **Get app**. Choose your site.
4. The dialog says the app will be installed on **Jira**. Under "Select any additional Atlassian apps that you would like to connect this app to", tick **Confluence**.
5. Click **Install**. Both lines should say **Installation successful**.

If Confluence says "Installation failed", open the link again, choose the site, tick **Confluence** and click **Install** again. Jira will say "Installation already exists on this product"; that is expected.

If the site has no Confluence space, SpecPin says so when you click **Try it with a sample page**. Create a space, then click it again.

## 3. The two-minute walkthrough

1. Open any Jira issue. Under the issue title, click the **View app actions** button and choose **SpecPin**. The SpecPin panel appears on the issue.
2. Read the two sentences at the top. They say what a pin does. Click **Try it with a sample page**.
3. SpecPin creates one Confluence page, "SpecPin sample: Checkout specification", as you. It pins the issue to two sections, **Refunds** and **Delivery**. The panel shows both as **Unchanged**.
4. Click **Make a formatting-only edit**. The page gets a new version. Both sections stay **Unchanged**. The issue is not flagged.
5. Click **Edit a section that is not pinned**. It edits a sentence under "Gift cards". The panel says "This edit changed no pinned section". The issue is still not flagged.
6. Click **Change a requirement**. The page gets a new version. **Refunds** shows **Changed**. **Delivery** stays **Unchanged**. The issue is flagged.

Run the steps in this order. The message after each step describes that edit. If an earlier edit already flagged a section, the message says so separately.

After each step the panel says that SpecPin "checked it straight away, without waiting for the page event". That means the result came from a direct check that the button ran, not from the page-updated event.

Every result comes from the real path. The page is written to Confluence, read back from Confluence and compared by the comparison code. Nothing is hard-coded. You can prove it: open the sample page in Confluence, edit a sentence in **Refunds** by hand, publish, return to the issue and click **Check now**.

## 4. What each screen means

**Banner colours** (stage 4 contract, 11.1):

| Colour | Title | Meaning |
|---|---|---|
| Green | Pinned sections are unchanged | The last check found no change in the pinned sections |
| Red | A pinned section changed | At least one pinned section changed or was removed |
| Blue | Change acknowledged | Someone accepted the change. SpecPin flags the issue again if a pinned section changes again |
| Yellow | SpecPin cannot confirm this pin, Pinned sections may have changed, or This pin is no longer checked | SpecPin cannot be sure the results are current. See limits below |

**Section labels:**

| Label | Meaning |
|---|---|
| Unchanged | The section means the same as when pinned |
| Unchanged at last check | Same, but the banner is yellow: the last check may be out of date |
| Changed | The text of the section changed. This flags the issue |
| Changed (acknowledged) | It changed and someone chose Acknowledge |
| Removed | The section is gone. This flags the issue |
| Renamed | The heading changed, the text did not. No flag |
| Moved | The section is under another heading, the text did not change. No flag |

**Buttons:**

- **Acknowledge** means "I have seen this change and my issue is still correct". The pinned version does not move, so a later change to that section flags again.
- **Re-pin to current version** means "my issue now depends on the page as it is today". It moves the pinned version.
- **Check now** reads the page and compares it, without waiting for an event.
- Acknowledge and Re-pin need edit permission on the issue and permission to view the page.

**The byline.** On a Confluence page, the SpecPin byline item lists the Jira issues pinned to that page and which are flagged.

**The overview.** The SpecPin page under the Jira Apps menu lists flagged issues across the site.

**The agent.** In Rovo chat, the SpecPin agent has one read-only action. It returns the same facts the panel shows. It does not decide anything: the comparison is done by code. The panel has an **Ask the SpecPin agent** button when Rovo is on. Run once on the team's development site on 16 Dec 2026: the agent called the action and reported the same result as the panel.

## 5. Try it on your own page

1. Edit the sample page by hand and click **Check now** (see section 3).
2. To pin a page of your own, paste its address under **Pin a page of your own**, click **Load sections**, tick one to twenty sections and click **Pin**.

## 6. What the app asks permission for, and why

SpecPin asks for six scopes:

| Scope | Why |
|---|---|
| `read:confluence-content.summary` | To receive the page-updated event |
| `read:page:confluence` | To read a page and compare it |
| `read:jira-work` | To check whether you can edit the issue and to list issues you can see |
| `storage:app` | To store pins and check results in Forge storage |
| `write:page:confluence` | To create the sample page and edit it when you click a step button |
| `read:space:confluence` | To find a space for the sample page. Creating a page needs a space id |

The two write and space scopes exist only for the sample. They are used as you, and only on pages SpecPin created. SpecPin has no delete scope. The app has no web trigger, no external network permission and no remote backend. The Forge CLI reported the production deployment (versions 2.0.0 and 2.1.0) as eligible for "Runs on Atlassian".

## 7. Known limits

- Events can arrive up to 3 minutes late (Atlassian's documented figure). That is why **Check now** exists. Each sample step button runs a direct check.
- A page that is moved to the trash or deleted sends SpecPin no event. SpecPin does not subscribe to those events because they need an extra scope. When you open the issue, SpecPin reads the page again and shows a yellow warning instead of green if it cannot be read. The overview lists flagged issues only, so an unflagged pin on a trashed page shows nowhere until someone opens that issue. The byline cannot help, because the page is gone.
- A section that is renamed and edited at the same time is reported as **Removed**. It flags, but the label is wrong.
- A deleted section whose exact text exists elsewhere on the page is reported as **Moved**. It does not flag.
- Live docs are not supported. Only regular pages.
- One page per issue and at most 20 sections.
- SpecPin says that text changed. It does not show what changed. It stores no page text, only hashes and heading titles. A before and after view is not built.
- Changed macro parameters and replaced images are not detected.
- The agent needs Rovo on the site.
- The sample step buttons replace the content of the sample page. SpecPin does not delete the sample page.

The acceptance suite records the engine's results: 12 of 12 cases pass. It is in `specpin/test/acceptance/`.

## 8. What the team has verified

Reported by the team as verified on its development site on 15 December 2026 (version 3.1.0, stage 3 features only):

- Data written from the Jira panel is readable in the Confluence event trigger.
- A Jira panel can read Confluence as the user. The Confluence byline can read Jira as the user.
- On a real page: an edit outside the pinned sections gives no flag, a text edit inside gives a flag, bold-only and empty-line edits give no flag. Re-pin, Check now and Acknowledge work. Events arrive within seconds.

Verified on the development site on 16 December 2026 (version 4.0.0): the sample page, the three step buttons and the agent (Rovo chat called the action and reported the same result as the panel).

Verified on a new, empty site on 16 December 2026 (production version 2.0.0, installed from the installation link, one account):

- Install into Jira and Confluence from one link. Confluence failed the first time because it was still being set up; a second install succeeded.
- With no Confluence space, **Try it with a sample page** said that no space was found and offered **Open Confluence**. After a space was created, it made the page and pinned Refunds and Delivery.
- The three step buttons: no flag, no flag, then Refunds changed and Delivery unchanged.
- The overview listed the flagged issue. The byline said "1 issue pinned, 1 flagged".
- A hand edit to Delivery, without clicking Check now: the page event arrived within about 3 minutes and Delivery showed Changed.
- Remove pin returned the panel to its empty state.
- The site had no Rovo (the Free plan does not include it). The panel correctly showed no agent button.

Verified on the team's main site, which has Rovo, on 16 December 2026 (production version 2.0.0, installed from the installation link): the sample flow on a fresh install, then **Ask the SpecPin agent**. Rovo chat opened with the SpecPin agent, which reported "1 of 2 pinned sections changed, first in version 2 … Refunds: changed, Delivery: unchanged", the same as the panel.

Not yet verified: a second account without access to the page, Change page or sections, and a site where the user cannot create pages.

## 9. Removing the sample

- **Remove pin** in the panel removes the pin. The sample page stays. The next **Try it with a sample page** uses the same page again.
- To delete the sample page, delete it in Confluence. The next click on **Try it with a sample page** finds the page gone and creates a new one.
