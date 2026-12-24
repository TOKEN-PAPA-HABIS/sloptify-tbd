import { expect, test } from "bun:test";
import sharp from "sharp";

import { extractPalette } from "../src/palette";

const image = (body: string, width = 400, height = 500) =>
  sharp(
    new TextEncoder().encode(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${body}</svg>`,
    ),
  );
/** Four fifths `main`, one fifth `second`. */
const post = (main: string, second: string, width = 400, height = 500) =>
  image(
    `<rect width="100%" height="100%" fill="${main}"/><rect width="100%" height="20%" fill="${second}"/>`,
    width,
    height,
  )
    .png()
    .toBuffer();

test("the main colours come back exactly, the largest first", async () => {
  const files = [await post("#2B1B12", "#E8833A"), await post("#2B1B12", "#F5E6CC")];
  expect(await extractPalette(files)).toEqual([
    { hex: "#2B1B12", share: 80 },
    { hex: "#E8833A", share: 10 },
    { hex: "#F5E6CC", share: 10 },
  ]);
});

test("near-identical colours are one colour", async () => {
  const files = [await post("#2B1B12", "#2E1D14"), await post("#2A1A11", "#E8833A")];
  const colors = await extractPalette(files);
  expect(colors).toHaveLength(2);
  expect(colors[0]!.share).toBe(90);
});

test("a large file does not count for more than a small one", async () => {
  const files = [await post("#2B1B12", "#2B1B12", 2000, 2000), await post("#F5E6CC", "#F5E6CC")];
  expect((await extractPalette(files)).map((color) => color.share)).toEqual([50, 50]);
});

test("the transparent part of a logo does not count", async () => {
  const logo = await image('<rect width="100" height="100" fill="#E8833A"/>').png().toBuffer();
  expect(await extractPalette([logo])).toEqual([{ hex: "#E8833A", share: 100 }]);
});

test("a photo gives a short list, and the same one every time", async () => {
  const photo = await image(
    `<defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#0B3D91"/><stop offset=".5" stop-color="#E8833A"/><stop offset="1" stop-color="#2E7D32"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/>`,
  )
    .jpeg({ quality: 80 })
    .toBuffer();
  const colors = await extractPalette([photo]);
  expect(colors.length).toBeGreaterThan(3);
  expect(colors.length).toBeLessThanOrEqual(12);
  expect(await extractPalette([photo])).toEqual(colors);
});
