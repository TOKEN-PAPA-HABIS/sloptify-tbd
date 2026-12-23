# 0014. Design system: Figma tokens on shadcn `base-mira`, with Tailwind's defaults removed

- **Status:** Accepted
- **Date:** 2026-12-23

## Context

The product design in Figma is dense (11 px base text, 24 and 32 px controls, 5/8/13 px radii) and has its own colour variables for dark and light. The scaffold used shadcn's `base-lyra` with its stock neutral tokens: square corners and a different scale. Two developers and several agents build screens in parallel, so the code needs one obvious way to express a Figma value, and a wrong value should be visible at once.

## Decision

- **Figma is the source.** Its "Theme" variables become CSS variables in `packages/ui/src/styles/globals.css`, for light and dark.
- **shadcn's token names stay** (`background`, `card`, `muted-foreground`, …), so registry components work after small changes. Figma concepts that shadcn lacks get their own names: `gate`, `agent`, `emphasis`, `link` and the status families `success`, `warning`, `danger` and `info`.
- **The base style is `base-mira`**, shadcn's compact style and the closest to the design. Components are then edited to match Figma.
- **Tailwind's type scale and radii are retuned to Figma's numbers** (`text-xs` = 11 px, `rounded-md` = 5 px), and its palette and other sizes are **removed**.
- **Dark is the default theme.**
- **`/design`**, a development-only page, shows every token and component. It replaces Storybook.

The mapping tables and the working rules are in `docs/ui.md`.

## Consequences

- Components from the registry land close to the design, because the classes they use already carry our sizes.
- A class outside the system (`bg-red-500`, `text-3xl`) has no effect. This stops drift, but it fails silently, so `docs/ui.md` warns about it.
- `text-xs` or `text-sm` means a different size than in Tailwind's documentation, and Figma's `text/muted` is our `subtle-foreground`. Both need the table.
- Adapted components cannot be overwritten with `shadcn add`. Upstream fixes are ported by hand.
- The Figma values are copied as they are, including some text colours below WCAG AA (`docs/known-gaps.md`). Fixing them is a design change, and then a change to a few lines in one file.

## Alternatives considered

- **Keep `base-lyra` and override the radii**: every component would need more edits than with `mira`.
- **Figma's names in code (`bg-surface`, `text-secondary`)**: closer to the design, but every registry component would have to be renamed, and `text-secondary` already means something else in shadcn.
- **New names for the type scale (`text-body-m`)**: clearer in our code, but registry components would keep Tailwind's sizes and look out of place.
- **Keep Tailwind's palette and rely on review**: drift is easy to miss in review, most of all in code written by agents.
- **Storybook**: a second build and more dependencies, for a team of three and a feature freeze on 1 January.
