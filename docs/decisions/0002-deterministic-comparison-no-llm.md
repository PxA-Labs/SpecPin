# 0002. Deterministic section comparison, no LLM in the core

- Status: Accepted
- Date: 2026-12-15

## Context

The app must decide which issues a page edit affects. An LLM could be asked whether a change is relevant to an issue. The hackathon's first judging criterion asks whether the app is "a genuine, working, non-trivial implementation" and "not just a shallow wrapper". Forge LLM usage is also billed to the developer.

## Decision

Detect changes with code the team writes: split the page at headings, normalise the text, hash each section, and compare hashes between versions. No LLM call is made in the detection path.

## Consequences

- Results are repeatable and can be unit-tested against a fixed suite.
- No per-use cost and no dependency on Rovo being enabled for the core feature.
- The app reports *that* text changed, not *whether it matters*. A person makes that judgement.
- Semantically trivial rewordings are flagged like any other change.

## Alternatives considered

- **LLM relevance check.** Rejected for the core: not repeatable, costly, and hard to verify. An optional Rovo agent may explain a change after detection.
- **Whole-page comparison only.** Rejected: equivalent to watching the page, which already exists.
