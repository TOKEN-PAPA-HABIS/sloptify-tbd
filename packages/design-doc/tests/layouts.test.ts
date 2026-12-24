import { describe, expect, test } from "bun:test";
import { fonts } from "@visora/fonts";

import {
  type Box,
  createDesign,
  type DesignContent,
  designDocSchema,
  formats,
  layouts,
  layoutsFor,
  MIN_TEXT_SIZE,
} from "../src/index";
import { sampleBrand, sampleCopies, samplePhoto } from "../src/samples";

// Every registered Layout goes through these checks, so a new one needs no test of its own.

const wideLogo = { width: 1600, height: 400 };
const photos = [samplePhoto, { ...samplePhoto, width: 1600, height: 700 }];

function inside(inner: Box, outer: Box) {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

function overlap(a: Box, b: Box) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

test("keys are unique", () => {
  expect(new Set(layouts.map((layout) => layout.key)).size).toBe(layouts.length);
});

test("a layout with a photo is offered only when there is one", () => {
  expect(layoutsFor("feed", { photo: true }).map((layout) => layout.key)).toContain("feed-photo");
  expect(layoutsFor("feed", { photo: false }).some((layout) => layout.photo)).toBe(false);
});

describe.each(layouts.map((layout) => [layout.key, layout] as const))("%s", (layoutKey, layout) => {
  const { width, height, margin } = formats[layout.format];
  const canvas = { x: 0, y: 0, width, height };
  const safe = {
    x: margin.left,
    y: margin.top,
    width: width - margin.left - margin.right,
    height: height - margin.top - margin.bottom,
  };

  // Each font in turn as the heading font, with short and long copy, two photos and two logos.
  const { tooLong: _, ...copies } = sampleCopies;
  const designs = Object.entries(copies).flatMap(([name, copy]) =>
    fonts.flatMap((font, index) => {
      const content: DesignContent = {
        copy,
        background: { mediaId: samplePhoto.mediaId },
        photo: layout.photo ? photos[index % 2]! : null,
      };
      const logo = index % 2 === 0 ? sampleBrand.logos.onDark : wideLogo;
      const brand = {
        ...sampleBrand,
        fonts: { heading: font.id, body: font.id },
        logos: { onDark: logo, onLight: logo },
      };
      const label = `${name} copy in ${font.id}`;
      return [{ label, copy, doc: createDesign({ layoutKey, content, brand }) }];
    }),
  );

  test("follows the format", () => {
    for (const { doc } of designs) {
      expect(doc).toMatchObject({ width, height, layoutKey });
      expect(designDocSchema.parse(doc)).toEqual(doc);
    }
  });

  test("shows the logo and every text, and the photo if it is a photo layout", () => {
    for (const { label, copy, doc } of designs) {
      const shown = doc.layers.flatMap((layer): string[] => {
        if (layer.type === "text") return [layer.slot];
        return layer.type === "image" ? [layer.source.kind] : [];
      });
      const expected = ["background", "logo", ...Object.keys(copy)];
      if (layout.photo) expected.push("photo");
      expect(shown.toSorted(), label).toEqual(expected.toSorted());
    }
  });

  test("has room for the copy at a readable size", () => {
    for (const { label, doc } of designs) {
      for (const layer of doc.layers) {
        if (layer.type !== "text") continue;
        expect(layer.fits, `${layer.slot}, ${label}`).toBe(true);
        expect(layer.size, `${layer.slot}, ${label}`).toBeGreaterThanOrEqual(MIN_TEXT_SIZE);
      }
    }
  });

  test("keeps text, logo, photo and button apart and inside the margins", () => {
    for (const { label, doc } of designs) {
      const items = doc.layers.flatMap((layer): { name: string; box: Box }[] => {
        if (layer.type === "shape") {
          return layer.purpose === "button" ? [{ name: "button", box: layer }] : [];
        }
        if (layer.type === "image") {
          const { kind } = layer.source;
          return kind === "background" ? [] : [{ name: kind, box: layer }];
        }
        // The call to action is part of its button.
        return layer.slot === "cta" ? [] : [{ name: layer.slot, box: layer }];
      });

      for (const [index, { name, box }] of items.entries()) {
        expect(inside(box, safe), `${name} inside the margins, ${label}`).toBe(true);
        for (const { name: otherName, box: other } of items.slice(index + 1)) {
          expect(overlap(box, other), `${name} over ${otherName}, ${label}`).toBe(false);
        }
      }
    }
  });

  test("stays inside the canvas and shows the photo large", () => {
    for (const { label, doc } of designs) {
      for (const layer of doc.layers) expect(inside(layer, canvas), label).toBe(true);
      const photo = doc.layers.find((l) => l.type === "image" && l.source.kind === "photo");
      // A quarter of the shorter side is the least that still shows a product.
      if (photo) {
        const longest = Math.max(photo.width, photo.height);
        expect(longest, label).toBeGreaterThan(Math.min(width, height) / 4);
      }
    }
  });
});
