import type { FontId } from "@visora/fonts";
import { textWidth } from "@visora/fonts/text-width";

/** Room for the few pairs of letters that a font draws further apart than the width table says. */
const SAFETY = 1.01;

type TextStyle = { font: FontId; weight: 400 | 700; lineHeight: number };
type Space = { width: number; height: number; sizes: { max: number; min: number } };

/**
 * Breaks a text into lines at the largest size that fits. A text that does not fit at `sizes.min`
 * keeps all its words and gets `fits: false`.
 */
export function fitText(text: string, style: TextStyle, { width, height, sizes }: Space) {
  const words = text.split(/\s+/).filter(Boolean);
  // Widths grow with the size, so measure once at size 1.
  const measure = (part: string) => textWidth(style.font, style.weight, part) * SAFETY;

  for (let size = sizes.max; ; size = Math.max(size - 2, sizes.min)) {
    const lines = wrap(words, measure, width / size);
    const fits =
      lines.length * size * style.lineHeight <= height &&
      lines.every((line) => measure(line) * size <= width);
    if (fits || size === sizes.min) {
      return { size, fits, lines: balance(words, measure, width / size, lines) };
    }
  }
}

function wrap(words: string[], measure: (text: string) => number, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const longer = line ? `${line} ${word}` : word;
    if (line && measure(longer) > width) {
      lines.push(line);
      line = word;
    } else {
      line = longer;
    }
  }
  return [...lines, line];
}

/** Evens out the lines, so that no single word is left alone on the last one. */
function balance(
  words: string[],
  measure: (text: string) => number,
  width: number,
  lines: string[],
) {
  let best = lines;
  let [low, high] = [0, width];
  for (let step = 0; step < 12; step++) {
    const middle = (low + high) / 2;
    const next = wrap(words, measure, middle);
    if (next.length <= lines.length && next.every((line) => measure(line) <= width)) {
      best = next;
      high = middle;
    } else {
      low = middle;
    }
  }
  return best;
}
