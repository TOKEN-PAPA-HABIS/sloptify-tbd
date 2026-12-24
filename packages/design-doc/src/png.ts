// Must come before anything that loads Konva: it makes Konva draw without a browser.
import "konva/skia-backend";

import type { FontId } from "@visora/fonts";
import { getFont } from "@visora/fonts";
import { fontFiles } from "@visora/fonts/files";
import Konva from "konva";
import { type Canvas, FontLibrary, type Image, loadImage } from "skia-canvas";

import { drawDesign, type ImageSource } from "./draw";
import type { DesignBrand } from "./layout";
import type { DesignDoc } from "./schema";

type PngOptions = {
  brand: Pick<DesignBrand, "palette" | "fonts">;
  /** Reads the file of an image layer: PNG, JPG or WebP. */
  readImage: (source: ImageSource) => Promise<Uint8Array>;
};

/**
 * Draws a design as a PNG with exactly the size of its **Format**. For server processes only: it
 * loads a native module, so never import it from code that Next.js bundles.
 */
export async function renderPng(doc: DesignDoc, { brand, readImage }: PngOptions) {
  for (const font of [brand.fonts.heading, brand.fonts.body]) useFont(font);

  const images = new Map<ImageSource, Image>();
  await Promise.all(
    doc.layers.map(async (layer) => {
      if (layer.type !== "image") return;
      images.set(layer.source, await loadImage(Buffer.from(await readImage(layer.source))));
    }),
  );

  const stage = new Konva.Stage({ width: doc.width, height: doc.height });
  try {
    const layer = new Konva.Layer({ listening: false });
    // Skia's image does the job of the browser's here, but its type is another one.
    const imageFor = (source: ImageSource) => images.get(source) as unknown as CanvasImageSource;
    layer.add(drawDesign(doc, { brand, imageFor }));
    stage.add(layer);
    const canvas = stage.toCanvas({ pixelRatio: 1 }) as unknown as Canvas;
    return new Uint8Array(await canvas.toBuffer("png"));
  } finally {
    stage.destroy();
  }
}

function useFont(id: FontId) {
  const { name } = getFont(id);
  if (!FontLibrary.has(name)) {
    FontLibrary.use(
      name,
      fontFiles(id).map(({ path }) => path),
    );
  }
}
