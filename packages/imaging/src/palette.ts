import { converter, differenceEuclidean, formatHex, wcagContrast } from "culori";
import sharp from "sharp";

/** WCAG contrast of two colours: 1 (the same) to 21 (black on white). */
export const contrast = (a: string, b: string) => wcagContrast(a, b);

/** `share` is the percentage of the files this colour covers. */
export type MeasuredColor = { hex: string; share: number };

/** Every file is measured at this size, so each one counts equally. */
const SAMPLE_PX = 320;
const MAX_COLORS = 12;
const MIN_SHARE = 1;
/** Colours closer than this (in OKLab) look like one colour to a person. */
const SAME_COLOR = 0.08;

const toOklab = converter("oklab");
const distance = differenceEuclidean("oklab");

/**
 * Measures the main colours of a brand's files, the largest first. Without AI, and always the same
 * for the same files. The shares do not add up to 100: small leftovers are not in the list.
 */
export async function extractPalette(files: Uint8Array[]): Promise<MeasuredColor[]> {
  // Pixels are first counted in small cubes of similar colours.
  const cubes = new Map<number, { weight: number; r: number; g: number; b: number }>();
  for (const file of files) {
    const { data } = await sharp(file)
      // The default kernel sharpens, which makes up colours along the edges of letters.
      .resize({ width: SAMPLE_PX, height: SAMPLE_PX, fit: "inside", kernel: "linear" })
      .toColourspace("srgb")
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    let visible = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i]! >= 128) visible++;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3]! < 128) continue;
      const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!];
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      const cube = cubes.get(key) ?? { weight: 0, r: 0, g: 0, b: 0 };
      const weight = 1 / visible;
      cube.weight += weight;
      cube.r += r * weight;
      cube.g += g * weight;
      cube.b += b * weight;
      cubes.set(key, cube);
    }
  }

  // Then every cube joins the closest larger colour, or starts a new one.
  const colors: { color: NonNullable<ReturnType<typeof toOklab>>; weight: number }[] = [];
  const largestFirst = [...cubes].sort(([a, x], [b, y]) => y.weight - x.weight || a - b);
  for (const [, { weight, r, g, b }] of largestFirst) {
    const color = toOklab({
      mode: "rgb",
      r: r / weight / 255,
      g: g / weight / 255,
      b: b / weight / 255,
    });
    let closest = null as (typeof colors)[number] | null;
    let gap = SAME_COLOR;
    for (const candidate of colors) {
      const current = distance(candidate.color, color);
      if (current < gap) {
        gap = current;
        closest = candidate;
      }
    }
    if (closest) closest.weight += weight;
    else colors.push({ color, weight });
  }

  return colors
    .map(({ color, weight }) => ({
      hex: formatHex(color).toUpperCase(),
      share: Math.round((weight / files.length) * 100),
    }))
    .filter(({ share }) => share >= MIN_SHARE)
    .sort((a, b) => b.share - a.share)
    .slice(0, MAX_COLORS);
}
