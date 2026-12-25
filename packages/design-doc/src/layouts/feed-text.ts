import type { Layout } from "../layout";

export const feedText = {
  key: "feed-text",
  format: "feed",
  photo: false,
  description:
    "Dark typographic feed post without a product photo. Logo and accent bar sit at the top, followed by an oversized headline, supporting subline, and a call-to-action button at the bottom. Suits announcements, promos, store updates, or brand statements.",
  arrange({ canvas, safe, background, fill, logo, text, button, stack }) {
    const logoLayers = logo("dark", { ...safe, width: 280, height: 80 });
    const logoBottom =
      logoLayers.length > 0
        ? Math.max(...logoLayers.map((layer) => layer.y + layer.height))
        : safe.y;

    const accentBar = fill({ x: safe.x, y: logoBottom + 36, width: 96, height: 10 }, "accent", {
      radius: 5,
    });

    const copy = stack(
      [
        text("headline", {
          ...safe,
          height: 480,
          sizes: { max: 120, min: 52 },
          weight: 700,
          color: "headingOnDark",
        }),
        text("subline", {
          ...safe,
          height: 260,
          sizes: { max: 44, min: 30 },
          color: "headingOnDark",
        }),
      ],
      { top: logoBottom + 88, gap: 36 },
    );

    const bottom = stack(
      [button({ ...safe, height: 100, size: 40, color: "accent", align: "left" })],
      { bottom: safe.y + safe.height, gap: 0 },
    );

    return [
      ...background("mainBackground"),
      ...fill({ ...canvas, height: Math.min(copy.bottom + 240, canvas.height) }, "mainBackground", {
        opacity: 0.88,
        fade: { to: "bottom", length: 240 },
      }),
      ...logoLayers,
      ...accentBar,
      ...copy.layers,
      ...bottom.layers,
    ];
  },
} as const satisfies Layout;
