import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { create, type Font as FontFile } from "fontkit";

import { fontFiles } from "../src/files";
import { type FontId, fontIdSchema, fonts, fontStyles } from "../src/index";

// Indonesian copy with a price and a discount, plus the punctuation that captions use.
const SAMPLE =
  "Diskon 20% semua kopi susu, mulai Rp15.000 – “cuma 3 hari” & gratis ongkir? ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789 .,:;!?'\"()/-+=@#*…•é’‘”";

const allFonts = fonts.map((font) => [font.id] as const);

function open(id: FontId) {
  return fontFiles(id).map(({ weight, path }) => ({
    weight,
    file: create(readFileSync(path)) as FontFile,
  }));
}

test("there is a choice for every style, and for headings and body text", () => {
  expect(new Set(fonts.map((font) => font.style))).toEqual(new Set(fontStyles));
  expect(new Set(fonts.map((font) => font.id)).size).toBe(fonts.length);
  expect(fonts.some((font) => (font.suits as readonly string[]).includes("body"))).toBe(true);
});

test("the fonts of the demo brand are included", () => {
  expect(fontIdSchema.safeParse("fraunces").success).toBe(true);
  expect(fontIdSchema.safeParse("plus-jakarta-sans").success).toBe(true);
  expect(fontIdSchema.safeParse("comic-sans").success).toBe(false);
});

test.each(allFonts)("%s draws every character of the sample", (id) => {
  for (const { file } of open(id)) {
    const missing = [...SAMPLE].filter((char) => !file.hasGlyphForCodePoint(char.codePointAt(0)!));
    expect(missing).toEqual([]);
  }
});

// Some fonts have old-style digits: 3, 4, 5, 7 and 9 hang below the line, so a price looks broken.
test.each(allFonts)("%s keeps its digits on the line", (id) => {
  for (const { file } of open(id)) {
    const lowest = [..."0123456789"].map(
      (digit) => file.glyphForCodePoint(digit.codePointAt(0)!).bbox.minY / file.unitsPerEm,
    );
    expect(Math.min(...lowest)).toBeGreaterThan(-0.1);
  }
});

test.each(allFonts)("%s has a licence that allows commercial use", async (id) => {
  const { license } = await import(`@fontsource/${id}/package.json`);
  expect(["OFL-1.1", "Apache-2.0"]).toContain(license);
});

test("the browser gets the same families, weights and files as a server process", () => {
  const imports = [
    ...readFileSync(new URL("../src/fonts.css", import.meta.url), "utf8").matchAll(
      /@import "(.+)";/g,
    ),
  ].map((match) => match[1]!);

  const faces = imports.map((path) => {
    const css = readFileSync(Bun.resolveSync(path, import.meta.dir), "utf8");
    return {
      name: css.match(/font-family: '(.+)'/)![1],
      weight: Number(css.match(/font-weight: (\d+)/)![1]),
      file: css.match(/files\/([^)]+\.woff2)/)![1],
    };
  });

  expect(faces).toEqual(
    fonts.flatMap((font) =>
      fontFiles(font.id).map(({ weight, path }) => ({
        name: font.name,
        weight,
        file: path.split("/").at(-1)!,
      })),
    ),
  );
});
