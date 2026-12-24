import { type FontId, getFont } from "./index";
import table from "./widths.json";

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
  // A character outside the table, such as an emoji, counts as a full square.
  for (const char of text) sum += list[position.get(char) ?? -1] ?? 1000;
  return sum / 1000;
}
