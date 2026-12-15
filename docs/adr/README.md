# Architecture Decision Records

One file per decision that is hard to reverse or that a future contributor would otherwise re-litigate: choosing a library, a data-model shape, a boundary between packages, a policy.

- Name files `NNNN-kebab-title.md` with a zero-padded, increasing number, e.g. `0001-test-runner.md`.
- Copy `template.md` to start.
- An accepted ADR is never rewritten. To change course, write a new ADR that supersedes it, and set the old one's status to `Superseded by NNNN`.
- The `domain-modeling` skill (also reached through `grill-with-docs`) creates and updates ADRs as decisions are resolved.

Decisions already made before this folder existed are recorded as rules in `AGENTS.md` and `docs/`. Write an ADR when one of them is revisited.
