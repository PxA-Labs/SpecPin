# Architecture decision records

Short records of decisions that are costly to reverse. Add a new numbered file when the team makes one; do not rewrite old records, supersede them.

| No. | Decision | Status |
|---|---|---|
| [0001](0001-one-app-across-jira-and-confluence.md) | One Forge app across Jira and Confluence, Jira required | Accepted |
| [0002](0002-deterministic-comparison-no-llm.md) | Deterministic section comparison, no LLM in the core | Accepted |
| [0003](0003-atlas-doc-format-for-page-bodies.md) | Read page bodies in Atlassian Document Format | Proposed |
| [0004](0004-store-hashes-not-page-text.md) | Store section hashes, not page text | Proposed |

## Template

```markdown
# NNNN. Title

- Status: Proposed | Accepted | Superseded by NNNN
- Date: YYYY-MM-DD

## Context
## Decision
## Consequences
## Alternatives considered
```
