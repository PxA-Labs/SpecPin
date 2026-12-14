# 0001. One Forge app across Jira and Confluence, Jira required

- Status: Accepted
- Date: 2026-12-15

## Context

SpecPin needs a surface in Jira (the issue panel), a surface in Confluence (the page byline) and a handler for Confluence page events that writes to Jira. Forge allows one app to declare compatibility with both products, with exactly one marked as required.

## Decision

Build a single app with `app.compatibility` set to Jira required and Confluence optional.

## Consequences

- One install link and one codebase for judges and users.
- The app must be installed into Jira first, then Confluence.
- Multi-product apps are restricted to a single site and can be listed on the Marketplace only as paid apps, so the Marketplace bonus prize is out of scope.
- The required product cannot be changed while installations exist.

## Alternatives considered

- **Two separate apps.** Rejected: they could not share storage, and two installs is a worse first-run experience.
- **Confluence required, Jira optional.** Rejected: the main user works in Jira, and a Jira-only install still shows a useful panel.

## Evidence

Verified on the development site on 15 December 2026: the Confluence page-updated event reached the app and the same handler wrote a Jira issue property.
