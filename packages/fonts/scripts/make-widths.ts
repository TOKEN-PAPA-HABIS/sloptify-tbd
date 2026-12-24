// Writes src/widths.json, the measurements that `textWidth` and `baselineOffset` read. Run it after adding a font.
import { readFileSync, writeFileSync } from "node:fs";
import { create, type Font as FontFile } from "fontkit";

import { fontFiles } from "../src/files";
import { fonts } from "../src/index";

/** Every width is in thousandths of the font size, in the order of `chars`. */
export function makeWidths() {
  const files = fonts.flatMap(({ id }) =>
    fontFiles(id).map(({ weight, path }) => ({
      id,
      weight,
      file: create(readFileSync(path)) as FontFile,
    })),
  );
  const shared = files
    .map(({ file }) => new Set(file.characterSet))
    .reduce((all, set) => all.intersection(set));
  const codes = [...shared].filter((code) => code >= 32).sort((a, b) => a - b);

  const widths: Record<string, Record<string, string>> = {};
  const baselines: Record<string, number> = {};
  for (const { id, weight, file } of files) {
    widths[id] ??= {};
    // Both weights of a font have the same ascent and descent, which a test checks.
    baselines[id] = Math.round(((file.ascent + file.descent) / 2 / file.unitsPerEm) * 1000);
    widths[id][weight] = codes
      .map((code) =>
        Math.round((file.glyphForCodePoint(code).advanceWidth / file.unitsPerEm) * 1000),
      )
      .join(" ");
  }
  return { chars: String.fromCodePoint(...codes), baselines, widths };
}

if (import.meta.main) {
  const path = new URL("../src/widths.json", import.meta.url);
  writeFileSync(path, `${JSON.stringify(makeWidths(), null, 2)}\n`);
}
