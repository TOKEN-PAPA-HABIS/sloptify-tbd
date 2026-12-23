import { fileURLToPath } from "node:url";

import { type FontId, getFont } from "./index";

/**
 * The font's files on disk, for a server process that draws text. They are the same files that
 * `fonts.css` gives the browser. Not for code that Next.js bundles.
 */
export function fontFiles(id: FontId): { weight: number; path: string }[] {
  return getFont(id).weights.map((weight) => ({
    weight,
    path: fileURLToPath(
      import.meta.resolve(`@fontsource/${id}/files/${id}-latin-${weight}-normal.woff2`),
    ),
  }));
}
