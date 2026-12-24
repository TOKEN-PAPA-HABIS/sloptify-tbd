import { type FontId, getFont } from "@visora/fonts";
import { baselineOffset, fontWeight } from "@visora/fonts/text-width";
import Konva from "konva";

import type { DesignBrand } from "./layout";
import type { DesignDoc, ImageLayer, ShapeLayer, TextLayer } from "./schema";

/** For whoever puts the nodes on a stage. A second copy of Konva would not know these nodes. */
export { Konva };

export type ImageSource = ImageLayer["source"];

type DrawOptions = {
  brand: Pick<DesignBrand, "palette" | "fonts">;
  /** The loaded image for a layer. A layer without one is left out, e.g. while it still loads. */
  imageFor: (source: ImageSource) => CanvasImageSource | undefined;
};

/**
 * Turns a design into Konva nodes, one for each layer and in the same order. The editor and the PNG
 * both use it. Load the fonts first: a canvas draws with another font when one is missing.
 */
export function drawDesign(doc: DesignDoc, { brand, imageFor }: DrawOptions): Konva.Group {
  const group = new Konva.Group({ clip: { x: 0, y: 0, width: doc.width, height: doc.height } });
  for (const layer of doc.layers) {
    if (layer.type === "image") {
      const image = imageFor(layer.source);
      if (image) group.add(drawImage(layer, image));
    } else {
      const { hex } = brand.palette[layer.color];
      group.add(
        layer.type === "shape"
          ? drawShape(layer, hex)
          : drawText(layer, hex, brand.fonts[layer.font]),
      );
    }
  }
  return group;
}

/** The CSS font shorthand of a text layer, also for `document.fonts.load`. */
export function cssFont({ size, weight }: Pick<TextLayer, "size" | "weight">, font: FontId) {
  return `${fontWeight(font, weight)} ${size}px "${getFont(font).name}"`;
}

function drawText(layer: TextLayer, color: string, font: FontId) {
  const { x, y, width, height, lines, size, lineHeight, align } = layer;
  // Not Konva.Text: that measures and cuts the lines again, with numbers that differ per browser.
  return new Konva.Shape({
    x,
    y,
    width,
    height,
    sceneFunc({ _context: context }) {
      context.font = cssFont(layer, font);
      context.fillStyle = color;
      context.textAlign = align;
      context.textBaseline = "alphabetic";
      // Otherwise Chromium rounds the width of each letter to whole pixels.
      context.textRendering = "geometricPrecision";
      const start = { left: 0, center: width / 2, right: width }[align];
      for (const [index, line] of lines.entries()) {
        const middle = (index + 0.5) * size * lineHeight;
        context.fillText(line, start, middle + baselineOffset(font) * size);
      }
    },
    hitFunc(context, shape) {
      context.beginPath();
      context.rect(0, 0, width, height);
      context.fillStrokeShape(shape);
    },
    // Without a fill, Konva skips the shape.
    fill: color,
  });
}

function drawShape({ x, y, width, height, radius, opacity, fade }: ShapeLayer, color: string) {
  const box = { x, y, width, height, cornerRadius: radius, opacity };
  if (!fade) return new Konva.Rect({ ...box, fill: color });

  // The gradient runs from where the fading starts to the edge where nothing is left.
  const { length } = fade;
  const [start, end] = {
    top: [point(0, length), point(0, 0)],
    bottom: [point(0, height - length), point(0, height)],
    left: [point(length, 0), point(0, 0)],
    right: [point(width - length, 0), point(width, 0)],
  }[fade.to] as [Point, Point];
  return new Konva.Rect({
    ...box,
    fillLinearGradientStartPoint: start,
    fillLinearGradientEndPoint: end,
    fillLinearGradientColorStops: [0, color, 1, `${color}00`],
  });
}

type Point = { x: number; y: number };
const point = (x: number, y: number): Point => ({ x, y });

function drawImage({ x, y, width, height, fit }: ImageLayer, image: CanvasImageSource) {
  const size = image as { naturalWidth?: number; naturalHeight?: number } & ImageBitmap;
  const natural = {
    width: size.naturalWidth || size.width,
    height: size.naturalHeight || size.height,
  };
  if (fit === "contain") {
    const scale = Math.min(width / natural.width, height / natural.height);
    const [w, h] = [natural.width * scale, natural.height * scale];
    return new Konva.Image({
      image,
      x: x + (width - w) / 2,
      y: y + (height - h) / 2,
      width: w,
      height: h,
    });
  }
  const scale = Math.max(width / natural.width, height / natural.height);
  const crop = { width: width / scale, height: height / scale };
  return new Konva.Image({
    image,
    x,
    y,
    width,
    height,
    crop: {
      ...crop,
      x: (natural.width - crop.width) / 2,
      y: (natural.height - crop.height) / 2,
    },
  });
}
