import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";

import { readUpload } from "../src/index";

const raster = ["image/png", "image/jpeg", "image/webp"];
const logo = [...raster, "image/svg+xml"];

const photo = (width = 60, height = 40) =>
  sharp({ create: { width, height, channels: 3, background: "#E8833A" } });
const svg = (body: string, size = 'width="100" height="50"') =>
  new TextEncoder().encode(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ${size}>${body}</svg>`,
  );
/** True when nothing at all was drawn. */
const isBlank = async (png: Uint8Array) => (await sharp(png).stats()).channels[3]!.max === 0;

test.each([
  ["PNG", () => photo().png(), "image/png", "png"],
  ["JPG", () => photo().jpeg(), "image/jpeg", "jpg"],
  ["WebP", () => photo().webp(), "image/webp", "webp"],
])("a %s is kept as it is", async (_, make, mime, extension) => {
  const bytes = await make().toBuffer();
  const image = await readUpload(bytes, raster);
  expect(image).toMatchObject({ mime, extension, width: 60, height: 40 });
  expect(image!.bytes).toEqual(bytes);
});

test("a photo taken sideways gets the size people see", async () => {
  const bytes = await photo().jpeg().withMetadata({ orientation: 6 }).toBuffer();
  expect(await readUpload(bytes, raster)).toMatchObject({ width: 40, height: 60 });
});

test("an SVG becomes a transparent PNG with a long side of 2048 px", async () => {
  const image = await readUpload(svg('<circle cx="25" cy="25" r="20" fill="#2B1B12"/>'), logo);
  expect(image).toMatchObject({ mime: "image/png", extension: "png", width: 2048, height: 1024 });
  const { channels, isOpaque } = await sharp(image!.bytes).stats();
  expect(isOpaque).toBe(false);
  expect(channels).toHaveLength(4);
});

test("an SVG cannot run scripts or load files", async () => {
  let requests = 0;
  const server = Bun.serve({
    port: 0,
    fetch: () => {
      requests++;
      return new Response();
    },
  });
  const folder = await mkdtemp(join(tmpdir(), "visora-svg-"));
  try {
    await photo().png().toFile(join(folder, "secret.png"));
    await Bun.write(join(folder, "secret.txt"), "secret");
    const text = '<text x="5" y="30" font-size="20">&x;</text>';
    const attempts = [
      svg("<script>alert(1)</script>"),
      svg(`<image xlink:href="http://localhost:${server.port}/x.png" width="50" height="50"/>`),
      svg(`<image xlink:href="file://${folder}/secret.png" width="50" height="50"/>`),
      svg(`<image xlink:href="${folder}/secret.png" width="50" height="50"/>`),
      new TextEncoder().encode(
        `<!DOCTYPE svg [<!ENTITY x SYSTEM "file://${folder}/secret.txt">]>${new TextDecoder().decode(svg(text))}`,
      ),
    ];
    for (const attempt of attempts) {
      const image = await readUpload(attempt, logo);
      // Refusing it is fine too.
      if (image) expect(await isBlank(image.bytes)).toBe(true);
    }
    expect(requests).toBe(0);
  } finally {
    await server.stop();
    await rm(folder, { recursive: true });
  }
});

test("an SVG that would eat all memory is refused", async () => {
  const entities = Array.from(
    { length: 9 },
    (_, i) => `<!ENTITY a${i + 1} "${`&a${i};`.repeat(10)}">`,
  );
  const bomb = `<!DOCTYPE svg [<!ENTITY a0 "lol">${entities.join("")}]>${new TextDecoder().decode(svg("<text>&a9;</text>"))}`;
  expect(await readUpload(new TextEncoder().encode(bomb), logo)).toBeNull();
  expect(await readUpload(svg("", 'width="100000" height="100000"'), logo)).toBeNull();
});

test("a file is judged by its content, not by what it claims to be", async () => {
  const gif = await photo().gif().toBuffer();
  const cutOff = (await photo(800, 800).png({ compressionLevel: 0 }).toBuffer()).subarray(0, 5000);
  expect(await readUpload(gif, logo)).toBeNull();
  expect(await readUpload(cutOff, logo)).toBeNull();
  expect(await readUpload(new TextEncoder().encode("%PDF-1.7"), logo)).toBeNull();
  expect(await readUpload(new Uint8Array(), logo)).toBeNull();
  expect(await readUpload(svg("<rect/>"), raster)).toBeNull();
});
