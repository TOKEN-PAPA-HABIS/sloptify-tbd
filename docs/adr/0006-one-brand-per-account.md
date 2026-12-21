# 0006. One brand per account; no organization plugin

- **Status:** Accepted
- **Date:** 2026-12-16

## Context

The Figma design has an organization switcher, which suggests several brands per user and team membership. The primary customer is a solo seller with one business, and the MVP has about two weeks of build time.

## Decision

- An account owns exactly one **Brand** in the MVP. Onboarding creates it, and there is no brand picker.
- "Organization" in the design means **Brand**. The Better Auth organization plugin is not installed.
- `brand` is still its own table, keyed by its owner, so multi-brand can be added later without reshaping campaign or asset data.

## Consequences

- No membership, roles or invitations to build, and every query is scoped by the user's single brand.
- The design's organization switcher is shown as the brand name only.
- Adding multi-brand later needs a brand picker and a "current brand" in the session, but no data migration for existing brands.

## Alternatives considered

- **Better Auth organization plugin now**: gives teams and switching for free, but adds membership and role tables, invitation flows and per-request org resolution that the primary customer does not need.
- **No brand table (brand fields on the user)**: simplest, but makes multi-brand a data migration.
