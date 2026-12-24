import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { create, type Font as FontFile } from "fontkit";

import { makeWidths } from "../scripts/make-widths";
import { fontFiles } from "../src/files";
import { fonts } from "../src/index";
import { baselineOffset, fontWeight, textWidth } from "../src/text-width";
import table from "../src/widths.json";

test("the width table is up to date (if not: bun run widths:generate)", () => {
  expect(table as ReturnType<typeof makeWidths>).toEqual(makeWidths());
});

// "AVATAR" has the pairs of letters that fonts move closest together.
const SAMPLES = [
  "Kopi Susu Senja Hangat Teman Nugas",
  "Diskon 20% semua menu, mulai Rp15.000!",
  "AVATAR Toko Yuk, Pesan Sekarang",
  "cuma 3 hari – gratis ongkir & cashback",
];

test.each(fonts.map((font) => [font.id] as const))("%s: close to the drawn width", (id) => {
  for (const { weight, path } of fontFiles(id)) {
    const file = create(readFileSync(path)) as FontFile;
    for (const sample of SAMPLES) {
      const drawn = file.layout(sample).advanceWidth / file.unitsPerEm;
      const ratio = textWidth(id, weight as 400 | 700, sample) / drawn;
      expect(ratio).toBeGreaterThan(0.995);
      expect(ratio).toBeLessThan(1.07);
    }
  }
});

test("both weights of a font have the same baseline", () => {
  for (const { id } of fonts) {
    for (const { path } of fontFiles(id)) {
      const { ascent, descent, unitsPerEm } = create(readFileSync(path)) as FontFile;
      expect(baselineOffset(id)).toBeCloseTo((ascent + descent) / 2 / unitsPerEm, 2);
    }
  }
});

test("a font with one weight is measured with that weight", () => {
  expect(fontWeight("lobster", 700)).toBe(400);
  expect(fontWeight("inter", 700)).toBe(700);
  expect(textWidth("lobster", 700, "Promo")).toBe(textWidth("lobster", 400, "Promo"));
});

test("an emoji takes the space an emoji font needs", () => {
  expect(textWidth("inter", 400, "🔥")).toBe(1.25);
});
