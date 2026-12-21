# 0008. `bun test` is the test runner

- **Status:** Accepted
- **Date:** 2026-12-16

## Context

The repo had no test runner, and the `tdd` and `implement` skills assume one. The logic worth testing is pure: Brand check rules (WCAG contrast is deterministic), the design-document schema, Layout placement, and the agent run state machine. The repo already runs on Bun.

## Decision

- Use **`bun test`** for unit and integration tests of pure logic in `packages/*`.
- React components are not tested in the MVP.
- A `test` task is added to `turbo.json` and the root scripts when the first test lands.

## Consequences

- No extra dependency or config; tests run with the same runtime as the app.
- Bun's test API is Jest-like, so most examples carry over, but some Jest/Vitest plugins and matchers do not exist.
- UI regressions are caught only by manual checks until component or end-to-end tests are added.

## Alternatives considered

- **Vitest**: richer ecosystem and browser mode, but another tool and config to maintain for no current need.
- **Jest**: slower and needs a TypeScript transform.
