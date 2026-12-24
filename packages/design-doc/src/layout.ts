import type { FontId } from "@visora/fonts";
import { textWidth } from "@visora/fonts/text-width";
import { wcagContrast } from "culori";

import { fitText } from "./fit-text";
import { type FormatKey, formats, MIN_TEXT_SIZE } from "./formats";
import type {
  Box,
  DesignContent,
  ImageLayer,
  Layer,
  PaletteRole,
  ShapeLayer,
  Size,
  TextLayer,
  TextSlot,
} from "./schema";

/** What a **Layout** needs from the **Brand kit**. */
export type DesignBrand = {
  palette: Record<PaletteRole, { hex: string }>;
  fonts: { heading: FontId; body: FontId };
  /** The sizes of the two logo files. */
  logos: { onDark: Size; onLight: Size };
};

export type Layout = {
  /** Stored in **Assets**, so never rename or remove one. */
  key: string;
  format: FormatKey;
  /** Whether it shows a product photo. Without a photo, use a **Layout** where this is false. */
  photo: boolean;
  /** How it looks and when it suits. Written for the agent, so in English and never shown. */
  description: string;
  /** Returns the layers from back to front. It must always give the same result for the same input. */
  arrange: (kit: LayoutKit) => Layer[];
};

type Align = "left" | "center" | "right";
/** `y` can be left out for a block that goes into `stack`. */
type Place = { x: number; y?: number; width: number; height: number; align?: Align };
/** `width` and `height` are the most the text may take. */
type TextOptions = Place & {
  /** `min` is at least MIN_TEXT_SIZE. */
  sizes: { max: number; min: number };
  color: PaletteRole;
  font?: "heading" | "body";
  weight?: 400 | 700;
  lineHeight?: number;
};
/** `width` is the widest the button may be, `size` the largest its text may be. */
type ButtonOptions = Place & { size: number; color: PaletteRole };

const share = { left: 0, center: 0.5, right: 1 };

export type LayoutKit = ReturnType<typeof createLayoutKit>;

/** The building blocks of a **Layout**. Each returns layers, and none when there is nothing to show. */
export function createLayoutKit(format: FormatKey, content: DesignContent, brand: DesignBrand) {
  const { width, height, margin } = formats[format];
  const canvas: Box = { x: 0, y: 0, width, height };
  /** The part of the canvas that text, the logo and the photo stay inside. */
  const safe: Box = {
    x: margin.left,
    y: margin.top,
    width: width - margin.left - margin.right,
    height: height - margin.top - margin.bottom,
  };

  /** The colour that reads best on top of `role`: use it for text on anything but the background. */
  function readableOn(role: PaletteRole): PaletteRole {
    const contrast = (other: PaletteRole) =>
      wcagContrast(brand.palette[other].hex, brand.palette[role].hex);
    return (["headingOnDark", "mainBackground", "lightBackground"] as const).reduce((best, next) =>
      contrast(next) > contrast(best) ? next : best,
    );
  }

  /** A filled rectangle. With `fadeTo` it becomes shade that keeps text on a picture readable. */
  function fill(
    box: Box,
    color: PaletteRole,
    options: Partial<Pick<ShapeLayer, "opacity" | "radius" | "fadeTo">> = {},
  ): Layer[] {
    return [{ type: "shape", purpose: "fill", ...box, color, opacity: 1, radius: 0, ...options }];
  }

  /** The generated background, on a plain colour that shows when there is none. */
  function background(color: PaletteRole, box = canvas): Layer[] {
    const layers = fill(box, color);
    if (content.background) {
      const source = { kind: "background" as const, mediaId: content.background.mediaId };
      layers.push({ type: "image", source, ...box, fit: "cover" });
    }
    return layers;
  }

  /** The cut-out product photo, as large as the space allows, in the middle of it. */
  function photo(space: Box): Layer[] {
    if (!content.photo) return [];
    const { mediaId, ...size } = content.photo;
    return [image({ kind: "photo", mediaId }, contain(size, space, 0.5))];
  }

  /** The logo version for a dark or a light background, inside the space, at its top. */
  function logo(on: "dark" | "light", space: Box, align: Align = "left"): Layer[] {
    const size = on === "dark" ? brand.logos.onDark : brand.logos.onLight;
    const box = contain(size, space, share[align]);
    return [image({ kind: "logo", on }, { ...box, y: space.y })];
  }

  /** A text of the **Asset**, as large as the space allows. Its height is what the lines need. */
  function text(slot: TextSlot, options: TextOptions): Layer[] {
    const { x, y = 0, width, height, sizes, color, align = "left" } = options;
    const { font = slot === "headline" ? "heading" : "body", weight = 400 } = options;
    const { lineHeight = slot === "headline" ? 1.1 : 1.35 } = options;
    const value = content.copy[slot];
    if (!value) return [];

    const fitted = fitText(
      value,
      { font: brand.fonts[font], weight, lineHeight },
      { width, height, sizes },
    );
    const layer: TextLayer = {
      type: "text",
      slot,
      x,
      y,
      width,
      height: Math.ceil(fitted.lines.length * fitted.size * lineHeight),
      ...fitted,
      font,
      weight,
      lineHeight,
      align,
      color: content.colors?.[slot] ?? color,
    };
    return [layer];
  }

  /** The call to action on a button that is as wide as its text needs. */
  function button(options: ButtonOptions): Layer[] {
    const { x, y = 0, width, height, size, color, align = "left" } = options;
    const padding = Math.round(height * 0.45);
    const [label] = text("cta", {
      x: 0,
      width: width - padding * 2,
      height,
      sizes: { max: size, min: MIN_TEXT_SIZE },
      color: readableOn(color),
      weight: 700,
      align: "center",
      lineHeight: 1.2,
    }) as TextLayer[];
    if (!label) return [];

    const lineWidth = (line: string) =>
      textWidth(brand.fonts[label.font], label.weight, line) * label.size;
    const longest = Math.max(...label.lines.map(lineWidth));
    const box = {
      y,
      height: Math.max(height, label.height),
      width: Math.min(width, Math.ceil(longest) + padding * 2),
    };
    const left = Math.round(x + (width - box.width) * share[align]);
    const shape = { opacity: 1, radius: box.height / 2, color };
    return [
      { type: "shape", purpose: "button", ...box, x: left, ...shape },
      {
        ...label,
        x: left + padding,
        width: box.width - padding * 2,
        y: Math.round(y + (box.height - label.height) / 2),
      },
    ];
  }

  return {
    canvas,
    safe,
    content,
    readableOn,
    fill,
    background,
    photo,
    logo,
    text,
    button,
    stack,
  };
}

const image = (source: ImageLayer["source"], box: Box): Layer => ({
  type: "image",
  source,
  ...box,
  fit: "contain",
});

/** The largest box with the shape of `size` inside `space`, centred from top to bottom. */
function contain(size: Size, space: Box, alongX: number): Box {
  const scale = Math.min(space.width / size.width, space.height / size.height);
  const [width, height] = [Math.round(size.width * scale), Math.round(size.height * scale)];
  return {
    x: Math.round(space.x + (space.width - width) * alongX),
    y: Math.round(space.y + (space.height - height) / 2),
    width,
    height,
  };
}

/**
 * Places blocks under each other, starting at `top` or ending at `bottom`. Empty blocks take no
 * space, so a design without a subline closes up. `top` and `bottom` of the result tell what is left.
 */
function stack(blocks: Layer[][], place: { gap: number } & ({ top: number } | { bottom: number })) {
  const shown = blocks
    .filter((block) => block.length > 0)
    .map((block) => {
      const top = Math.min(...block.map((layer) => layer.y));
      return { block, top, height: Math.max(...block.map((l) => l.y + l.height)) - top };
    });
  const total =
    shown.reduce((sum, { height }) => sum + height, 0) + place.gap * Math.max(shown.length - 1, 0);

  const start = "top" in place ? place.top : place.bottom - total;
  let y = start;
  const layers = shown.flatMap(({ block, top, height }) => {
    const moved = block.map((layer) => ({ ...layer, y: layer.y - top + y }));
    y += height + place.gap;
    return moved;
  });
  return { layers, top: start, bottom: start + total };
}
