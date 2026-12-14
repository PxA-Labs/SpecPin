# 0004. Store section hashes, not page text

- Status: Proposed
- Date: 2026-12-15

## Context

To detect a change, the app must remember what each pinned section looked like at pin time. It could store the text itself or a hash of it. Older page versions can be fetched from Confluence on demand (verified on 15 December 2026).

## Decision

Store, for each pinned section, its key (heading path) and a hash of its normalised text. Fetch the old and new bodies from Confluence when the before and after view is opened.

## Consequences

- Page content is not copied into app storage, which keeps the data-handling story simple.
- The before and after view depends on Confluence still holding the pinned version.
- Showing a diff costs two REST calls at view time.

## Alternatives considered

- **Store normalised section text.** Simpler to display and independent of version history, but duplicates page content in app storage. Keep as the fallback if old versions prove unreliable.
