# 0011. Konva renders both the editor and the exported PNG

- **Status:** Accepted
- **Date:** 2026-12-22

## Context

Users edit an **Asset** on a canvas in the browser, and the worker renders the same design to a PNG for the **Brand check** and for export. What users see must be what they export. The brief proposed Konva for the editor and left the server renderer open.

## Decision

- The editor uses `konva` + `react-konva`. The worker renders the same nodes with `konva` on its `skia-canvas` backend.
- `packages/design-doc` owns the mapping from a `DesignDoc` to Konva nodes, and both sides use it. The stored format stays our own Zod `DesignDoc`, never Konva's JSON.
- Brand fonts come from `@fontsource/*` packages, and both sides load the same font files.

## Consequences

- There is one drawing model to learn, build and debug.
- The browser and Skia are still different text engines, so line breaks can differ slightly. Compare the two on real **Layouts** early.
- `skia-canvas` is a native module that downloads its binary in a postinstall script. Bun blocks those by default, so list it in `trustedDependencies`.
- A 1080×1350 spike (gradient, photo, wrapped text in a custom font) rendered under Bun in about 1.3 s, startup included.

## Alternatives considered

- **Headless Chromium**: would match the browser's text exactly, but adds a browser to the worker image and its memory use.
- **Satori + resvg**: lays out HTML-like markup, so the editor and the export would need two separate drawing models.
