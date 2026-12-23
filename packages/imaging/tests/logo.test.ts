import { expect, test } from "bun:test";
import sharp from "sharp";

import { prepareLogo } from "../src/logo";

const png = (body: string) =>
  sharp(
    new TextEncoder().encode(
      `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100">${body}</svg>`,
    ),
  )
    .png()
    .toBuffer();

// Bars instead of letters, so the tests do not depend on the installed fonts.
const name = (color: string) =>
  [70, 100, 130, 160].map((x) => `<rect x="${x}" y="30" width="16" height="40" fill="${color}"/>`);
const icon = (color: string) => `<circle cx="35" cy="50" r="20" fill="${color}"/>`;
const badge = (base: string, drawing: string) =>
  `<circle cx="100" cy="50" r="48" fill="${base}"/><rect x="80" y="40" width="40" height="20" fill="${drawing}"/>`;

async function pixel(bytes: Uint8Array, x: number, y: number) {
  const { data, info } = await sharp(bytes).raw().toBuffer({ resolveWithObject: true });
  return [...data.subarray((y * info.width + x) * 4, (y * info.width + x) * 4 + 4)];
}
const WHITE = [255, 255, 255, 255];
const BLACK = [26, 26, 26, 255];

test.each([
  ["a dark name", name("#2B1B12"), "light", WHITE],
  ["a white name", name("#FFFFFF"), "dark", BLACK],
  ["an orange icon beside a dark name", [icon("#E8833A"), ...name("#2B1B12")], "light", WHITE],
  // The yellow icon is easier to see on dark, but there the name would disappear.
  ["a yellow icon beside a dark name", [icon("#FFD600"), ...name("#2B1B12")], "light", WHITE],
  ["an orange icon beside a cream name", [icon("#E8833A"), ...name("#F5E6CC")], "dark", BLACK],
] as const)("%s keeps all its parts in one colour", async (_, parts, suits, color) => {
  const logo = await png([...parts].join(""));
  const prepared = await prepareLogo(logo);

  expect(prepared.suits).toBe(suits);
  expect(prepared.variant).toMatchObject({ mime: "image/png", width: 200, height: 100 });
  const { bytes } = prepared.variant!;
  expect(await pixel(bytes, 78, 50)).toEqual([...color]);
  if (parts.length > 4) expect(await pixel(bytes, 35, 50)).toEqual([...color]);

  const alpha = (image: Uint8Array) => sharp(image).extractChannel(3).raw().toBuffer();
  expect(await alpha(bytes)).toEqual(await alpha(logo));
});

test.each([
  ["dark", badge("#2B1B12", "#FFFFFF"), "light", WHITE],
  ["white", badge("#FFFFFF", "#1D4ED8"), "dark", BLACK],
] as const)("the drawing on a %s badge stays readable as a hole", async (_, body, suits, color) => {
  const { suits: found, variant } = await prepareLogo(await png(body));

  expect(found).toBe(suits);
  expect(await pixel(variant!.bytes, 65, 50)).toEqual([...color]);
  expect((await pixel(variant!.bytes, 100, 50))[3]).toBe(0);
});

test.each([
  ["white", "#FFFFFF", "light"],
  ["dark", "#2B1B12", "dark"],
] as const)("a logo on a solid %s background needs a second file", async (_, color, suits) => {
  const logo = await png(
    `<rect width="200" height="100" fill="${color}"/>${name("#E8833A").join("")}`,
  );
  const jpeg = await sharp(logo).jpeg().toBuffer();

  expect(await prepareLogo(logo)).toEqual({ suits, variant: null });
  expect(await prepareLogo(jpeg)).toEqual({ suits, variant: null });
});

test("transparent corners do not make a solid tile a transparent logo", async () => {
  const logo = await png(
    `<rect x="50" width="100" height="100" rx="18" fill="#1D4ED8"/><circle cx="100" cy="50" r="20" fill="#FFFFFF"/>`,
  );
  expect((await prepareLogo(logo)).variant).toBeNull();
});

test("an empty image has no variant", async () => {
  expect((await prepareLogo(await png(""))).variant).toBeNull();
});

test("the same logo gives the same variant", async () => {
  const logo = await png(badge("#C62828", "#FFEB3B"));
  expect(await prepareLogo(logo)).toEqual(await prepareLogo(logo));
});
