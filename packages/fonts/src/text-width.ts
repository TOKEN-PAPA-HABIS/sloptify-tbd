import { type FontId, getFont } from "./index";
import table from "./widths.json";

/** For a character that is not in the table, such as an emoji. Emoji fonts use about 1.25. */
const UNKNOWN = 1250;

const position = new Map([...table.chars].map((char, index) => [char, index]));
const widths = new Map<string, number[]>();

function widthsOf(id: FontId, weight: number) {
  const key = `${id} ${weight}`;
  let list = widths.get(key);
  if (!list) {
    const byWeight: Record<string, string> = table.widths[id];
    list = byWeight[weight]!.split(" ").map(Number);
    widths.set(key, list);
  }
  return list;
}

/** The weight a font really has: some have only one, and asking for bold would give a fake one. */
export function fontWeight(id: FontId, wanted: 400 | 700): 400 | 700 {
  const { weights } = getFont(id);
  return weights.includes(wanted) ? wanted : weights[0]!;
}

/**
 * How wide a text is at a font size of 1. It adds up the characters and ignores kerning, which
 * makes it up to 7% wider than the drawn text and almost never narrower. Being plain arithmetic, it
 * gives the same answer in every browser and on the server.
 */
export function textWidth(id: FontId, weight: 400 | 700, text: string): number {
  const list = widthsOf(id, fontWeight(id, weight));
  let sum = 0;
  for (const char of text) sum += list[position.get(char) ?? -1] ?? UNKNOWN;
  return sum / 1000;
}

/**
 * How far the baseline lies below the middle of a line, at a font size of 1. Browsers round the
 * numbers they give for this, so ask the font file instead.
 */
export function baselineOffset(id: FontId): number {
  return table.baselines[id] / 1000;
}
