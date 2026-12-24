type Edges = { top: number; right: number; bottom: number; left: number };

export type Format = {
  width: number;
  height: number;
  /** Space at each edge that text, the logo and the photo stay out of. */
  margin: Edges;
};

const all = (size: number): Edges => ({ top: size, right: size, bottom: size, left: size });

/** The preset **Formats**. An **Asset** stores the key, so never rename or remove one. */
export const formats = {
  feed: { width: 1080, height: 1350, margin: all(72) },
  /**
   * Instagram draws its own name bar and message box over a story, so 14% at the top and 20% at the
   * bottom stay free. A story placed as an ad would need more at the bottom (about 35%).
   */
  story: { width: 1080, height: 1920, margin: { top: 270, right: 72, bottom: 384, left: 72 } },
  listing: { width: 1080, height: 1080, margin: all(72) },
  banner: { width: 1200, height: 628, margin: all(48) },
} as const satisfies Record<string, Format>;

export type FormatKey = keyof typeof formats;

/** The smallest text allowed, in pixels: about 10 pt when a 1080 px wide post fills a phone. */
export const MIN_TEXT_SIZE = 28;
