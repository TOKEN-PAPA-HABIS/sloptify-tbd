import { expect, test } from "bun:test";

import { fitText } from "../src/fit-text";

const style = { font: "inter", weight: 700, lineHeight: 1.2 } as const;
const space = { width: 600, height: 240, sizes: { max: 100, min: 28 } };

test("a short text gets the largest size", () => {
  expect(fitText("Promo", style, space)).toEqual({ size: 100, fits: true, lines: ["Promo"] });
});

test("a longer text gets smaller until it fits", () => {
  const { size, fits, lines } = fitText("Diskon 20% semua kopi susu hari ini", style, space);
  expect(fits).toBe(true);
  expect(size).toBeLessThan(100);
  expect(lines.length * size * style.lineHeight).toBeLessThanOrEqual(space.height);
});

test("no single word is left alone on the last line", () => {
  const { lines } = fitText("Kopi susu gula aren terbaik di Bogor", style, {
    width: 700,
    height: 300,
    sizes: { max: 60, min: 60 },
  });
  expect(lines).toEqual(["Kopi susu gula aren", "terbaik di Bogor"]);
});

test("line breaks and double spaces in the input do not matter", () => {
  expect(fitText("Kopi \n  susu", style, space)).toEqual(fitText("Kopi susu", style, space));
});
