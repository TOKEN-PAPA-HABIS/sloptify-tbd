import sharp from "sharp";

import type { StoredImage } from "./index";

export type Background = "dark" | "light";

export type PreparedLogo = {
  /** The background the uploaded logo is readable on. */
  suits: Background;
  /**
   * The logo in one colour, for the other background. Null when the logo brings its own background
   * instead of transparency: then the seller has to upload a second file.
   */
  variant: StoredImage | null;
};

/** The lightness (0 to 100) of a typical dark and light design background. */
const BACKGROUND_LIGHTNESS = { dark: 10, light: 100 };
const VARIANT_COLOR = { dark: 0xff, light: 0x1a };
const VARIANT_MAX_PX = 2048;
/** Large enough to see thin letters, small enough to look at every pixel. */
const ANALYSIS_PX = 512;

/** A pixel counts as part of the logo from this alpha up. */
const VISIBLE_ALPHA = 128;
/** A logo that fills more of its own box than this has a background, even with rounded corners. */
const MAX_FILLED = 0.95;
/** Two parts of a logo differ clearly from this distance in lightness (0 to 100) up. */
const MIN_LIGHTNESS_GAP = 35;

const linear = Float64Array.from({ length: 256 }, (_, value) => {
  const channel = value / 255;
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
});

type Pixels = { data: Uint8Array; width: number; height: number };

/** CIE lightness of the pixel at `i`, 0 to 100. Equal steps look equally large. */
function lightnessAt(data: Uint8Array, i: number): number {
  const y =
    0.2126 * linear[data[i]!]! + 0.7152 * linear[data[i + 1]!]! + 0.0722 * linear[data[i + 2]!]!;
  return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
}

async function readPixels(bytes: Uint8Array, maxPx: number): Promise<Pixels> {
  const { data, info } = await sharp(bytes)
    .autoOrient()
    .resize({ width: maxPx, height: maxPx, fit: "inside", withoutEnlargement: true })
    .toColourspace("srgb")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/**
 * Finds the background a logo suits, and makes the version for the other one. Without AI, and
 * always the same for the same file.
 */
export async function prepareLogo(bytes: Uint8Array): Promise<PreparedLogo> {
  const pixels = await readPixels(bytes, ANALYSIS_PX);
  const { levels, filled } = visiblePixels(pixels);
  if (levels.length === 0) return { suits: "light", variant: null };
  if (filled > MAX_FILLED) return { suits: ownBackground(pixels), variant: null };

  const groups = splitByLightness(levels);
  // A round badge with a drawing on it: in one colour it would become a solid disc. So the drawing
  // becomes a hole, and only the badge itself has to stand out from the background.
  const base = groups && isDrawnOnBase(pixels, groups) ? groups : null;
  const suits = readableOn(
    base ? [base.main] : groups ? [groups.main, groups.other] : [average(levels)],
  );

  const target = suits === "dark" ? "light" : "dark";
  return { suits, variant: await inOneColor(bytes, target, base) };
}

function visiblePixels({ data, width, height }: Pixels) {
  const levels: number[] = [];
  let left = width;
  let right = -1;
  let top = height;
  let bottom = -1;
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i += 4) {
      if (data[i + 3]! < VISIBLE_ALPHA) continue;
      levels.push(lightnessAt(data, i));
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  const box = (right - left + 1) * (bottom - top + 1);
  return { levels, filled: levels.length / box };
}

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** The background a logo without transparency brings along: the colour along its edge. */
function ownBackground({ data, width, height }: Pixels): Background {
  const edge: number[] = [];
  for (let y = 0; y < height; y++) {
    const step = y === 0 || y === height - 1 ? 1 : Math.max(1, width - 1);
    for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * 4;
      if (data[i + 3]! >= VISIBLE_ALPHA) edge.push(lightnessAt(data, i));
    }
  }
  return edge.length > 0 && average(edge) < 50 ? "dark" : "light";
}

/** The background from which every part stands out. The part that is hardest to see decides. */
function readableOn(parts: number[]): Background {
  const hardestToSee = (background: Background) =>
    Math.min(...parts.map((level) => Math.abs(level - BACKGROUND_LIGHTNESS[background])));
  return hardestToSee("dark") > hardestToSee("light") ? "dark" : "light";
}

type Groups = {
  /** Lightness between the two groups. */
  threshold: number;
  /** Average lightness of the group that covers the most, and of the other one. */
  main: number;
  other: number;
};

/** Splits the logo into its dark and light part (Otsu's method). Null when it is all one part. */
function splitByLightness(levels: number[]): Groups | null {
  const histogram = Array.from({ length: 101 }, () => 0);
  for (const level of levels) histogram[Math.round(level)]!++;
  const total = levels.length;
  const sum = histogram.reduce((acc, count, level) => acc + count * level, 0);

  let best = 0;
  let split = null as { dark: number; light: number; darkCount: number } | null;
  let darkCount = 0;
  let darkSum = 0;
  for (let level = 0; level < 100; level++) {
    darkCount += histogram[level]!;
    darkSum += histogram[level]! * level;
    if (darkCount === 0 || darkCount === total) continue;
    const dark = darkSum / darkCount;
    const light = (sum - darkSum) / (total - darkCount);
    const between = darkCount * (total - darkCount) * (light - dark) ** 2;
    if (between > best) {
      best = between;
      split = { dark, light, darkCount };
    }
  }
  if (!split || split.light - split.dark < MIN_LIGHTNESS_GAP) return null;

  const { dark, light } = split;
  const threshold = (dark + light) / 2;
  return split.darkCount * 2 >= total
    ? { threshold, main: dark, other: light }
    : { threshold, main: light, other: dark };
}

/**
 * True when the smaller part lies on the larger one, like letters on a badge. False when the parts
 * stand apart, like an orange cup next to a brown name: those both have to stay.
 */
function isDrawnOnBase({ data, width, height }: Pixels, groups: Groups): boolean {
  const CLEAR = 0;
  const DARK = 1;
  const LIGHT = 2;
  const smaller = groups.main > groups.other ? DARK : LIGHT;
  const parts = new Uint8Array(width * height);
  for (let p = 0, i = 0; p < parts.length; p++, i += 4) {
    if (data[i + 3]! < VISIBLE_ALPHA) continue;
    parts[p] = lightnessAt(data, i) <= groups.threshold ? DARK : LIGHT;
  }

  let touchesBase = 0;
  let touchesNothing = 0;
  const compare = (a: number, b: number) => {
    if (a === b || (a !== smaller && b !== smaller)) return;
    if (a === CLEAR || b === CLEAR) touchesNothing++;
    else touchesBase++;
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      if (x + 1 < width) compare(parts[p]!, parts[p + 1]!);
      if (y + 1 < height) compare(parts[p]!, parts[p + width]!);
    }
  }
  return touchesBase > touchesNothing;
}

/** Keeps the shape and transparency of the logo. With a `base`, what is drawn on it becomes a hole. */
async function inOneColor(
  bytes: Uint8Array,
  background: Background,
  base: Groups | null,
): Promise<StoredImage> {
  const { data, width, height } = await readPixels(bytes, VARIANT_MAX_PX);
  const color = VARIANT_COLOR[background];
  for (let i = 0; i < data.length; i += 4) {
    if (base && data[i + 3]! > 0) {
      const strength = (lightnessAt(data, i) - base.other) / (base.main - base.other);
      data[i + 3] = Math.round(data[i + 3]! * Math.min(1, Math.max(0, strength)));
    }
    data[i] = data[i + 1] = data[i + 2] = color;
  }
  const png = await sharp(data, { raw: { width, height, channels: 4 } })
    .png()
    .toBuffer();
  return { bytes: png, mime: "image/png", extension: "png", width, height };
}
