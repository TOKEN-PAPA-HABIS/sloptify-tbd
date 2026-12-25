import { expect, setDefaultTimeout, test } from "bun:test";
import sharp from "sharp";

import { cutOut } from "../src/cutout";

// The real model, which takes seconds for one photo.
setDefaultTimeout(60_000);

/** A bottle on a table, from 240 to 360 across and from 120 to 520 down. */
const scene = (extra = "") =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600">
    <defs>
      <linearGradient id="wall" x2="0" y2="1"><stop stop-color="#dfe6ea"/><stop offset="1" stop-color="#c4ced4"/></linearGradient>
      <linearGradient id="body"><stop stop-color="#7a1c12"/><stop offset="0.4" stop-color="#d8402c"/><stop offset="1" stop-color="#6a160d"/></linearGradient>
    </defs>
    <rect width="600" height="600" fill="url(#wall)"/>
    <rect y="470" width="600" height="130" fill="#b9a48c"/>
    ${extra}
    <ellipse cx="300" cy="520" rx="80" ry="12" fill="#8d7a64"/>
    <rect x="275" y="120" width="50" height="90" rx="8" fill="#2a2a2a"/>
    <rect x="240" y="200" width="120" height="320" rx="24" fill="url(#body)"/>
    <rect x="240" y="300" width="120" height="110" fill="#fff4e6"/>
  </svg>`);

const pixel = async (image: Uint8Array, left: number, top: number) => [
  ...(await sharp(image).extract({ left, top, width: 1, height: 1 }).raw().toBuffer()),
];

test("the product stays, its surroundings go, and the picture is as large as the product", async () => {
  const photo = await sharp(scene()).jpeg({ quality: 95 }).toBuffer();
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
  const photo = await sharp(scene()).rotate(-90).jpeg().withMetadata({ orientation: 6 }).toBuffer();
  const cutout = (await cutOut(photo))!;
  expect(cutout.height).toBeGreaterThan(cutout.width * 2);
});

test("a photo with nothing in it has no cut-out, and a broken file does not block the next", async () => {
  const wall = await sharp({
    create: { width: 400, height: 300, channels: 3, background: "#dddddd" },
  })
    .jpeg()
    .toBuffer();
  const [broken, nothing] = await Promise.allSettled([
    cutOut(new Uint8Array([1, 2, 3])),
    cutOut(wall),
  ]);
  expect(broken.status).toBe("rejected");
  expect(nothing).toEqual({ status: "fulfilled", value: null });
});
