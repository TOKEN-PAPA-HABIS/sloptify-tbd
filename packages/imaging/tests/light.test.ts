import { expect, test } from "bun:test";
import sharp from "sharp";

import { isTooDark } from "../src/light";

/** A product of one colour in the middle of a background of another. */
const photo = (background: string, product: string) =>
  sharp({ create: { width: 400, height: 300, channels: 3, background } })
    .composite([
      { input: { create: { width: 120, height: 120, channels: 3, background: product } } },
    ])
    .jpeg()
    .toBuffer();

test("only a photo without any light is too dark", async () => {
  expect(await isTooDark(await photo("#101010", "#302018"))).toBe(true);
  expect(await isTooDark(await photo("#D8D0C8", "#302018"))).toBe(false);
  expect(await isTooDark(await photo("#101010", "#E8833A"))).toBe(false);
});
