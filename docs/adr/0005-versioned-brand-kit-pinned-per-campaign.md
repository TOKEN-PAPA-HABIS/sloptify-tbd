# 0005. The brand kit is versioned, and each campaign pins its version

- **Status:** Accepted
- **Date:** 2026-12-16

## Context

A user may change the brand kit (a colour, a font) while a campaign is still being produced or reviewed. If campaigns read the live brand kit, a running campaign would silently change style mid-way, and the **Brand check** would judge assets against a palette they were not made with.

## Decision

- Every change to a **Brand kit** creates a new numbered version. The latest approved version is the active one.
- A version proposed by the agent needs an **Approval**. A change the user makes directly on the Brand Kit page becomes the new active version without one, because a human made it.
- Each **Campaign** stores the id of the brand kit version active when it started, and the agent, renderer and **Brand check** read only that version.
- A campaign can start only once an approved brand kit exists.

## Consequences

- Editing the brand kit never changes a running campaign, and the Brand Kit page can show "used in N campaigns" per version.
- Old versions are kept for as long as a campaign references them.
- Code must never read "the brand's current kit" when working on a campaign.

## Alternatives considered

- **A single mutable brand kit**: simpler, but causes the silent mid-campaign changes above.
- **Copying the brand kit into each campaign**: also isolates campaigns, but duplicates data and loses the link between a campaign and the version it used.
