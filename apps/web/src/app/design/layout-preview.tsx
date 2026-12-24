"use client";

import { createDesign, type DesignBrand, type DesignContent, getLayout } from "@visora/design-doc";
import type { ImageSource } from "@visora/design-doc/draw";
import {
  sampleBrand,
  sampleBrightBrand,
  sampleCopies,
  samplePhoto,
} from "@visora/design-doc/samples";
import { getFont } from "@visora/fonts";
import { Badge } from "@visora/ui/components/badge";
import { useMemo } from "react";

import { DesignCanvas } from "@/components/design-canvas";

const svg = (width: number, height: number, body: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`,
  )}`;

const CUP = svg(
  900,
  1200,
  `<path d="M130 260h640l-70 840a80 80 0 0 1-80 70H280a80 80 0 0 1-80-70z" fill="#C89A6B"/>
   <path d="M158 600h584l-42 500a80 80 0 0 1-80 70H280a80 80 0 0 1-80-70z" fill="#7B4A2A"/>
   <rect x="90" y="170" width="720" height="110" rx="40" fill="#F4F1EC"/>
   <path d="M520 0h70l-50 180h-70z" fill="#E4572E"/>
   <circle cx="450" cy="760" r="130" fill="#F4F1EC"/>`,
);
/** Light and busy on purpose: text has to stay readable on it. */
const PICTURE = svg(
  1200,
  1200,
  `<rect width="1200" height="1200" fill="#D9B48A"/>
   <circle cx="240" cy="260" r="340" fill="#F6E3C5"/><circle cx="980" cy="420" r="300" fill="#B97A4B"/>
   <circle cx="420" cy="1040" r="380" fill="#8C5A35"/><circle cx="1080" cy="1080" r="240" fill="#F1CFA0"/>`,
);
const logo = (width: number, height: number, color: string) =>
  svg(
    width,
    height,
    `<rect x="40" y="40" width="${width - 80}" height="${height - 80}" rx="${height / 4}" fill="none" stroke="${color}" stroke-width="60"/>
     <circle cx="${width / 2}" cy="${height / 2}" r="${height / 5}" fill="${color}"/>`,
  );

const brands: { title: string; brand: DesignBrand; picture: boolean }[] = [
  { title: "Dark brand, with a background picture", brand: sampleBrand, picture: true },
  { title: "Bright brand, without a picture", brand: sampleBrightBrand, picture: false },
];

const copies = [
  ["short", "Short text"],
  ["long", "Long text"],
  ["headlineOnly", "Headline only"],
  ["tooLong", "Too long"],
] as const;

function Sample({
  layoutKey,
  copy,
  title,
  brand,
  picture,
}: {
  layoutKey: string;
  copy: keyof typeof sampleCopies;
  title: string;
  brand: DesignBrand;
  picture: boolean;
}) {
  const { doc, imageUrl } = useMemo(() => {
    const content: DesignContent = {
      copy: sampleCopies[copy],
      background: picture ? { mediaId: samplePhoto.mediaId } : null,
      photo: getLayout(layoutKey).photo ? samplePhoto : null,
    };
    return {
      doc: createDesign({ layoutKey, content, brand }),
      imageUrl(source: ImageSource) {
        if (source.kind === "background") return PICTURE;
        if (source.kind === "photo") return CUP;
        const { width, height } = source.on === "dark" ? brand.logos.onDark : brand.logos.onLight;
        const { headingOnDark, mainBackground } = brand.palette;
        return logo(width, height, (source.on === "dark" ? headingOnDark : mainBackground).hex);
      },
    };
  }, [layoutKey, copy, brand, picture]);
  const fits = doc.layers.every((layer) => layer.type !== "text" || layer.fits);

  return (
    <figure className="flex flex-col gap-1.5">
      <DesignCanvas
        doc={doc}
        brand={brand}
        imageUrl={imageUrl}
        width={doc.width > doc.height ? 300 : 190}
        label={`${layoutKey}, ${title}`}
        className="rounded-md"
      />
      <figcaption className="flex h-4.5 items-center justify-between text-2xs text-muted-foreground">
        {title}
        {!fits && <Badge variant="danger">Text does not fit</Badge>}
      </figcaption>
    </figure>
  );
}

/** One **Layout** with sample content, in two brands that look nothing alike. */
export function LayoutPreview({ layoutKey }: { layoutKey: string }) {
  return (
    <div className="flex flex-col gap-6 rounded-lg border p-4">
      {brands.map(({ title: brandTitle, brand, picture }) => (
        <div key={brandTitle} className="flex flex-col gap-2">
          <p className="text-muted-foreground">
            {brandTitle}. {getFont(brand.fonts.heading).name} and {getFont(brand.fonts.body).name}
          </p>
          <div className="flex flex-wrap gap-4">
            {copies.map(([copy, title]) => (
              <Sample key={copy} {...{ layoutKey, copy, title, brand, picture }} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
