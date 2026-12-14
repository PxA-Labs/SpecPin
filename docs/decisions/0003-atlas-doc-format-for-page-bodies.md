# 0003. Read page bodies in Atlassian Document Format

- Status: Proposed
- Date: 2026-12-15

## Context

The Confluence v2 REST API returns page bodies in several formats. Both `storage` (XHTML-like markup) and `atlas_doc_format` (a JSON document tree) were confirmed to work for current and older versions of a page on 15 December 2026.

## Decision

Use `atlas_doc_format` for sectionising and comparison.

## Consequences

- Headings are nodes in a JSON array, so splitting into sections is a tree walk with no HTML parsing or extra dependency.
- Formatting is expressed as marks on text nodes, which makes "ignore formatting" a matter of dropping marks.
- The before and after view can be rendered with UI Kit's ADF renderer.
- If a page type returns an unexpected document shape, the app needs a whole-page fallback.

## Alternatives considered

- **`storage` format.** Works, but needs an XML/HTML parser and custom handling of macro markup.

## To confirm before accepting

Behaviour on pages with tables, macros and no headings, checked against the acceptance suite fixtures.
