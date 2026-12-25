import type { Layout } from "../layout";

export const bannerText = {
  key: "banner-text",
  format: "banner",
  photo: false,
  description:
    "Wide landscape typographic banner without a product photo. Logo, bold headline, subline, and call-to-action button align cleanly on the left over a shaded background. Suits campaign headers, store announcements, and text-only ads.",
  arrange({ canvas, safe, background, fill, logo, text, button, stack }) {
    const top = stack(
      [
        logo("dark", { ...safe, width: 220, height: 56 }),
        text("headline", {
          ...safe,
          width: 980,
          height: 200,
          sizes: { max: 82, min: 36 },
          weight: 700,
          color: "headingOnDark",
        }),
        text("subline", {
          ...safe,
          width: 920,
          height: 130,
          sizes: { max: 34, min: 28 },
          color: "headingOnDark",
        }),
      ],
      { top: safe.y, gap: 16 },
    );

    const bottom = stack(
      [button({ ...safe, height: 82, size: 34, color: "accent", align: "left" })],
      { bottom: safe.y + safe.height, gap: 0 },
    );

    return [
      ...background("mainBackground"),
      ...fill(canvas, "mainBackground", { opacity: 0.88 }),
      ...top.layers,
      ...bottom.layers,
    ];
  },
} as const satisfies Layout;
