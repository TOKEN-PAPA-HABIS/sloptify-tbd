import { expect, setDefaultTimeout, test } from "bun:test";
import sharp from "sharp";

import { cutOut } from "../src/cutout";

// The real model, which takes seconds for one photo.
setDefaultTimeout(60_000);

const bottle = `<rect x="275" y="120" width="50" height="90" rx="8" fill="#2a2a2a"/>
    <rect x="240" y="200" width="120" height="320" rx="24" fill="url(#body)"/>
    <rect x="240" y="300" width="120" height="110" fill="#fff4e6"/>`;
/** A bottle, from 240 to 360 across and from 120 to 520 down. */
const draw = (surroundings: string) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600">
    <defs>
      <linearGradient id="wall" x2="0" y2="1"><stop stop-color="#dfe6ea"/><stop offset="1" stop-color="#c4ced4"/></linearGradient>
      <linearGradient id="body"><stop stop-color="#7a1c12"/><stop offset="0.4" stop-color="#d8402c"/><stop offset="1" stop-color="#6a160d"/></linearGradient>
    </defs>
    ${surroundings}
    ${bottle}
  </svg>`);
const onTable = draw(`<rect width="600" height="600" fill="url(#wall)"/>
    <rect y="470" width="600" height="130" fill="#b9a48c"/>
    <ellipse cx="300" cy="520" rx="80" ry="12" fill="#8d7a64"/>`);

const pixel = async (image: Uint8Array, left: number, top: number) => [
  ...(await sharp(image).extract({ left, top, width: 1, height: 1 }).raw().toBuffer()),
];

test("the product stays, its surroundings go, and the picture is as large as the product", async () => {
  const photo = await sharp(onTable).jpeg({ quality: 95 }).toBuffer();
  const cutout = (await cutOut(photo))!;

  expect(cutout).toMatchObject({ mime: "image/webp", extension: "webp" });
  expect(Math.abs(cutout.width - 120)).toBeLessThan(20);
  expect(Math.abs(cutout.height - 400)).toBeLessThan(25);

  const [, , , corner] = await pixel(cutout.bytes, 1, 1);
  expect(corner).toBe(0);
  // The label, in the colour it has in the photo.
  const [r, g, b, alpha] = await pixel(cutout.bytes, Math.round(cutout.width / 2), 235);
  expect(alpha).toBe(255);
  expect(Math.abs(r! - 0xff) + Math.abs(g! - 0xf4) + Math.abs(b! - 0xe6)).toBeLessThan(12);
});

test("a photo taken sideways is cut out upright", async () => {
  // The camera stores the picture on its side, and how to turn it.
  const photo = await sharp(onTable).rotate(-90).jpeg().withMetadata({ orientation: 6 }).toBuffer();
  const cutout = (await cutOut(photo))!;
  expect(cutout.height).toBeGreaterThan(cutout.width * 2);
});

test("a product that is cut out already stays as it is", async () => {
  const photo = await sharp(draw("")).png().toBuffer();
  const cutout = (await cutOut(photo))!;
  expect(Math.abs(cutout.width - 120)).toBeLessThan(5);
  expect(Math.abs(cutout.height - 400)).toBeLessThan(5);
});

test("a photo with nothing in it has no cut-out", async () => {
  const wall = sharp({ create: { width: 400, height: 300, channels: 3, background: "#dddddd" } });
  expect(await cutOut(await wall.jpeg().toBuffer())).toBeNull();
});
