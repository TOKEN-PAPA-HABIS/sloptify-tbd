# 0014. Line breaks and text sizes are computed once and stored in the design

- **Status:** Accepted
- **Date:** 2026-12-24

## Context

The browser and `skia-canvas` are different text engines (ADR 0011). If each wrapped a text itself, a word could move to the next line in the exported PNG. The size of a text also has to be known without drawing: by the **Layout**, which gives the photo the space the text leaves, and by the API, which has neither a canvas nor `skia-canvas`.

## Decision

- A **Layout** computes the size and the line breaks of a text, and the `DesignDoc` stores them. Drawing never wraps text.
- Widths come from `packages/fonts/src/widths.json`, a table of character widths generated from the font files. Kerning is ignored.

## Consequences

- The same input gives the same design in the browser, the API, the worker and in tests.
- For the 30 fonts and four sample texts, the computed width was between 0.2% too small and 6.5% too large compared with `skia-canvas`. A margin of 1% covers the first case; in the second, a line is a little shorter than it could be.
- The table takes 45 kB and must be generated again when a font is added. A test fails otherwise.
- Changing a text means running the **Layout** again, not editing one layer.

## Alternatives considered

- **Let Konva wrap the text**: nothing to compute, but lines can differ between the editor and the export, and the API could not make a design.
- **Read the font files with `fontkit` at run time**: exact, but the browser would have to download and parse whole files.
