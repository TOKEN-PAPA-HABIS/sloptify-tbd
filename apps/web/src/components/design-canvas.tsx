"use client";

import type { DesignBrand, DesignDoc } from "@visora/design-doc";
import type { ImageSource } from "@visora/design-doc/draw";
import "@visora/fonts/fonts.css";
import { cn } from "@visora/ui/lib/utils";
import { useEffect, useRef } from "react";

type DesignCanvasProps = {
  doc: DesignDoc;
  brand: Pick<DesignBrand, "palette" | "fonts">;
  imageUrl: (source: ImageSource) => string;
  /** The width on the page, in pixels. */
  width: number;
  /** What the image shows, for people who cannot see it. */
  label: string;
  className?: string;
};

/** Shows a design exactly as its PNG will look. It cannot be edited. */
export function DesignCanvas({ doc, brand, imageUrl, width, label, className }: DesignCanvasProps) {
  const container = useRef<HTMLDivElement>(null);
  const scale = width / doc.width;
  const height = Math.round(doc.height * scale);

  useEffect(() => {
    let stage: { destroy: () => void } | undefined;
    let cancelled = false;

    async function show() {
      // Konva needs a browser, so it stays out of the server's bundle.
      const { cssFont, drawDesign, Konva } = await import("@visora/design-doc/draw");
      const images = new Map<ImageSource, HTMLImageElement>();
      await Promise.all(
        doc.layers.map(async (layer) => {
          if (layer.type === "text") {
            // A canvas does not wait for fonts, and the browser loads only the ones in use.
            const font = cssFont(layer, brand.fonts[layer.font]);
            await document.fonts.load(font, layer.lines.join(""));
          }
          if (layer.type === "image") {
            const image = new Image();
            image.src = imageUrl(layer.source);
            // A picture that does not load leaves a gap; the rest is still worth showing.
            await image.decode().then(
              () => images.set(layer.source, image),
              () => undefined,
            );
          }
        }),
      );
      if (cancelled || !container.current) return;

      const newStage = new Konva.Stage({ container: container.current, width, height });
      stage = newStage;
      const layer = new Konva.Layer({ listening: false, scale: { x: scale, y: scale } });
      layer.add(drawDesign(doc, { brand, imageFor: (source) => images.get(source) }));
      newStage.add(layer);
    }

    void show();
    return () => {
      cancelled = true;
      stage?.destroy();
    };
  }, [doc, brand, imageUrl, width, height, scale]);

  return (
    <div
      ref={container}
      role="img"
      aria-label={label}
      className={cn("overflow-hidden bg-muted", className)}
      style={{ width, height }}
    />
  );
}
