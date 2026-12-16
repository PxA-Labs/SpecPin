# SpecPin privacy policy

Last updated: 16 December 2026

SpecPin is a Forge app for Jira and Confluence, built by a student team for the Codegeist 2026 hackathon. It lets a person pin sections of a Confluence page to a Jira issue and flags the issue when a pinned section changes.

## Where data lives

SpecPin runs entirely on Atlassian's Forge platform (Runs on Atlassian). It has no servers of its own and sends no data outside Atlassian. Everything it stores is kept in Forge storage for the site where it is installed.

## What SpecPin stores

For each Jira issue with a pin:

- the issue's id and key, and the Confluence page's id;
- the page version that was pinned and the latest version checked;
- for each pinned section: its heading titles (for example "Refunds"), its position, and a SHA-256 hash of the section's content;
- the Atlassian account id of the person who pinned it and of the person who last acknowledged a change, with the times.

If someone uses "Try it with a sample page", SpecPin also stores the sample page's id, its space id, the account id of the person who created it, and the time.

SpecPin does **not** store the body text of Confluence pages or the text of Jira issues. It compares hashes, not text. It does not store names, email addresses or any other profile information.

## What SpecPin reads

When you use it, SpecPin reads the pinned Confluence page and the Jira issue as you (with your permissions), to show the panel and compare sections. When a page is updated, it reads the page to check pinned sections. Page and issue text is used only in memory for that check and is not stored or logged.

## What SpecPin writes

SpecPin creates or edits a Confluence page only when you click a sample button ("Try it with a sample page" and the three sample edits). It writes only to the sample page it created.

## Rovo agent

The SpecPin Rovo agent answers questions about pin status from the stored records above. It reads no page text.

## Retention and deletion

Removing a pin in the app deletes that pin's records at once. Other records stay until the app is uninstalled; after that, Atlassian deletes the app's Forge storage for the site under its own Forge data retention rules.

## Contact

Questions about this policy: contact the team through the GitHub account that published this page.
