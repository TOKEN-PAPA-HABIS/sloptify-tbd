import { describe, expect, test } from "bun:test";
import { wcagContrast } from "culori";
import { Canvas, loadImage } from "skia-canvas";

import { createDesign, type DesignContent, layouts, type ShapeLayer } from "../src/index";
import { renderPng } from "../src/png";
import { sampleBrand, sampleBrightBrand, sampleCopies, samplePhoto } from "../src/samples";

const content: DesignContent = {
  copy: sampleCopies.short,
  background: { mediaId: samplePhoto.mediaId },
  photo: samplePhoto,
};

/** Red, with blue at the far left and right, which `cover` has to crop away. */
async function wideBackground() {
  const canvas = new Canvas(3000, 1000);
  const context = canvas.getContext("2d");
  context.fillStyle = "#0000FF";
  context.fillRect(0, 0, 3000, 1000);
  context.fillStyle = "#FF0000";
  context.fillRect(500, 0, 2000, 1000);
  return canvas.toBuffer("png");
}

async function plain(width: number, height: number, color: string, type: "png" | "webp") {
  const canvas = new Canvas(width, height);
  const context = canvas.getContext("2d");
  context.fillStyle = color;
  context.fillRect(0, 0, width, height);
  return canvas.toBuffer(type);
}

const readImage = (source: { kind: string }) =>
  source.kind === "background"
    ? wideBackground()
    : source.kind === "photo"
      ? plain(samplePhoto.width, samplePhoto.height, "#00FF00", "png")
      : plain(512, 512, "#FFFFFF", "webp");

async function pixels(png: Uint8Array) {
  const image = await loadImage(Buffer.from(png));
  const context = new Canvas(image.width, image.height).getContext("2d");
  context.drawImage(image, 0, 0);
  const at = (x: number, y: number) =>
    `#${Array.from(context.getImageData(Math.round(x), Math.round(y), 1, 1).data.slice(0, 3))
      .map((value) => value.toString(16).padStart(2, "0"))
      .join("")}`.toUpperCase();
  return { width: image.width, height: image.height, at };
}

test("draws background, photo and button in their place and colour", async () => {
  const doc = createDesign({ layoutKey: "feed-photo", content, brand: sampleBrand });
  const { width, height, at } = await pixels(
    await renderPng(doc, { brand: sampleBrand, readImage }),
  );

  expect({ width, height }).toEqual({ width: 1080, height: 1350 });
  // The background fills the canvas from edge to edge, and what does not fit is cropped.
  expect(at(2, 1340)).toBe("#FF0000");
  expect(at(1077, 1340)).toBe("#FF0000");

  const photo = doc.layers.find((l) => l.type === "image" && l.source.kind === "photo")!;
  expect(at(photo.x + photo.width / 2, photo.y + photo.height - 10)).toBe("#00FF00");
  const logo = doc.layers.find((l) => l.type === "image" && l.source.kind === "logo")!;
  expect(at(logo.x + 10, logo.y + 10)).toBe("#FFFFFF");
  const button = doc.layers.find((l) => l.type === "shape" && l.purpose === "button") as ShapeLayer;
  expect(at(button.x + 20, button.y + button.height / 2)).toBe(sampleBrand.palette.accent.hex);
});

test("draws text with the brand's font", async () => {
  const headlineOnly = { copy: sampleCopies.headlineOnly, background: null, photo: samplePhoto };
  const draw = (heading: "fraunces" | "anton") => {
    const brand = { ...sampleBrand, fonts: { ...sampleBrand.fonts, heading } };
    // The same design for both, so only the font can make the difference.
    const doc = createDesign({
      layoutKey: "feed-photo",
      content: headlineOnly,
      brand: sampleBrand,
    });
    return renderPng(doc, { brand, readImage });
  };
  const [fraunces, again, anton] = [
    await draw("fraunces"),
    await draw("fraunces"),
    await draw("anton"),
  ];
  expect(Buffer.from(again).equals(fraunces)).toBe(true);
  expect(Buffer.from(anton).equals(fraunces)).toBe(false);
});

test("an image that cannot be read is an error, not a design with a hole", async () => {
  const doc = createDesign({ layoutKey: "feed-photo", content, brand: sampleBrand });
  const broken = () => Promise.reject(new Error("file is gone"));
  expect(renderPng(doc, { brand: sampleBrand, readImage: broken })).rejects.toThrow("file is gone");
});

describe.each(layouts.map((layout) => [layout.key, layout] as const))("%s", (layoutKey, layout) => {
  const photo = layout.photo ? samplePhoto : null;

  // Pure white and pure black are the worst pictures the image model could make.
  test.each(["#FFFFFF", "#000000"])("text is readable on a %s picture", async (picture) => {
    for (const brand of [sampleBrand, sampleBrightBrand]) {
      const doc = createDesign({
        layoutKey,
        content: { ...content, copy: sampleCopies.long, photo },
        brand,
      });
      const behind = { ...doc, layers: doc.layers.filter((layer) => layer.type !== "text") };
      const png = await renderPng(behind, {
        brand,
        readImage: () => plain(64, 64, picture, "png"),
      });
      const { width, height, at } = await pixels(png);
      expect({ width, height }).toEqual({ width: doc.width, height: doc.height });

      for (const layer of doc.layers) {
        if (layer.type !== "text") continue;
        for (const x of [0.1, 0.5, 0.9]) {
          for (const y of [0.05, 0.5, 0.95]) {
            const color = at(layer.x + layer.width * x, layer.y + layer.height * y);
            const contrast = wcagContrast(brand.palette[layer.color].hex, color);
            expect(contrast, `${layer.slot} on ${color}`).toBeGreaterThanOrEqual(4.5);
          }
        }
      }
    }
  });
});
