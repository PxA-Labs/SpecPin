# Judge guide

> **State of this guide.** It describes the stage 4 design in [`contracts/stage-4.md`](contracts/stage-4.md). The sample page, the three step buttons and the agent were **run once on the team's development site on 16 December 2026 (one issue, one account)** and gave the expected results. The team has not yet confirmed the install steps on a second site. Parts that depend on this are marked. What the team verified on its own development site on 15 December 2026 is listed in [section 8](#8-what-the-team-has-verified).

SpecPin is a Forge app. You pin a Jira issue to sections of a Confluence page. When the page is edited, SpecPin flags the issue only if the meaning of a pinned section changed.

## 1. What you need

- A site with Jira and Confluence where you are a site admin.
- One Jira issue that you can edit.
- One Confluence space where you can add pages. A personal space is enough.
- Rovo on the site, only if you want to try the agent.

## 2. Install

1. Open the installation link: **INSTALLATION LINK: the team adds it here**.
2. Install into **Jira** first.
3. Open the same link again and install into **Confluence**. Atlassian says that for an app with two products "you must tell your user to install it on both Atlassian apps" ([Distribute your apps](https://developer.atlassian.com/platform/forge/distribute-your-apps/)).

The exact screens are not yet confirmed on a second site. The team fills in this step after it has done that.

## 3. The two-minute walkthrough

Button labels are those of the stage 4 contract, section 11. Check them against the app you see.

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

The stage 4 contract (13.2) lists six scopes. Two are new in stage 4.

| Scope | Why |
|---|---|
| `read:confluence-content.summary` | To receive the page-updated event |
| `read:page:confluence` | To read a page and compare it |
| `read:jira-work` | To check whether you can edit the issue and to list issues you can see |
| `storage:app` | To store pins and check results in Forge storage |
| `write:page:confluence` (new) | To create the sample page and edit it when you click a step button |
| `read:space:confluence` (new) | To find a space for the sample page. Creating a page needs a space id |

The two new scopes exist only for the sample. They are used as you, and only on pages SpecPin created. SpecPin has no delete scope. The app has no web trigger, no external network permission and no remote backend. Eligibility for "Runs on Atlassian" was verified on the deployed version 3.1.0 only. It is **not yet checked** for the stage 4 manifest ([`contracts/stage-4.md`](contracts/stage-4.md) section 17).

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

Not verified on a real site: the sample page, the step buttons, the agent, and a clean install on a second site.

## 9. Removing the sample

- **Remove pin** in the panel removes the pin. The sample page stays. The next **Try it with a sample page** uses the same page again.
- To delete the sample page, delete it in Confluence. The next click on **Try it with a sample page** finds the page gone and creates a new one.
