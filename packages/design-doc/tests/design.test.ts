import { expect, test } from "bun:test";

import { createDesign, type DesignContent, designDocSchema, type TextLayer } from "../src/index";
import { sampleBrand, sampleCopies, samplePhoto } from "../src/samples";

const content: DesignContent = { copy: sampleCopies.short, background: null, photo: samplePhoto };
const design = (change: Partial<DesignContent> = {}) =>
  createDesign({ layoutKey: "feed-photo", content: { ...content, ...change }, brand: sampleBrand });

const textOf = (doc: ReturnType<typeof design>, slot: string) =>
  doc.layers.find((layer) => layer.type === "text" && layer.slot === slot) as TextLayer;

test("the same content gives the same design", () => {
  expect(design()).toEqual(design());
});

test("a new text is fitted again and keeps the rest of the content", () => {
  const before = design({ colors: { headline: "accent" } });
  const copy = { ...before.content.copy, headline: sampleCopies.long.headline };
  const after = createDesign({
    layoutKey: before.layoutKey,
    content: { ...before.content, copy },
    brand: sampleBrand,
  });

  expect(textOf(after, "headline").lines.join(" ")).toBe(sampleCopies.long.headline);
  expect(textOf(after, "headline").size).toBeLessThan(textOf(before, "headline").size);
  expect(textOf(after, "headline").color).toBe("accent");
  expect(textOf(after, "subline").lines).toEqual(textOf(before, "subline").lines);
  expect(after.content.photo).toEqual(samplePhoto);
});

test("a text that is too long keeps every word and says that it does not fit", () => {
  const headline = Array.from({ length: 33 }, () => "promo").join(" ");
  const layer = textOf(design({ copy: { headline } }), "headline");
  expect(layer.fits).toBe(false);
  expect(layer.lines.join(" ")).toBe(headline);
});

test("one word that is wider than the design does not fit", () => {
  const layer = textOf(design({ copy: { headline: "a".repeat(80) } }), "headline");
  expect(layer).toMatchObject({ fits: false });
});

test("the button text uses the colour that reads best on the button", () => {
  const cta = (accent: string) => {
    const palette = { ...sampleBrand.palette, accent: { hex: accent } };
    const brand = { ...sampleBrand, palette };
    return textOf(createDesign({ layoutKey: "feed-photo", content, brand }), "cta").color;
  };
  expect(cta("#E8833A")).toBe("mainBackground");
  expect(cta("#7A1F1F")).toBe("lightBackground");
});

test("colours are stored as roles, so a hex code is refused", () => {
  const doc = design();
  expect(designDocSchema.safeParse(doc).success).toBe(true);
  expect(JSON.stringify(doc)).not.toContain("#");
  const layers = doc.layers.map((l) => (l.type === "text" ? { ...l, color: "#FF0000" } : l));
  expect(designDocSchema.safeParse({ ...doc, layers }).success).toBe(false);
});

test("an unknown layout is an error", () => {
  expect(() => createDesign({ layoutKey: "nope", content, brand: sampleBrand })).toThrow("nope");
});
