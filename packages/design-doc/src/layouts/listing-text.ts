import type { Layout } from "../layout";

export const listingText = {
  key: "listing-text",
  format: "listing",
  photo: false,
  description:
    "Square typographic post without a product photo. Logo and accent bar sit at the top left, large headline and subline fill the middle, and a call-to-action button sits at the bottom left. Suits square promos, info cards, and brand announcements.",
  arrange({ canvas, safe, background, fill, logo, text, button, stack }) {
    const logoLayers = logo("dark", { ...safe, width: 260, height: 74 });
    const logoBottom =
      logoLayers.length > 0
        ? Math.max(...logoLayers.map((layer) => layer.y + layer.height))
        : safe.y;

    const accentBar = fill({ x: safe.x, y: logoBottom + 32, width: 88, height: 10 }, "accent", {
      radius: 5,
    });

    const copy = stack(
      [
        text("headline", {
          ...safe,
          height: 380,
          sizes: { max: 108, min: 48 },
          weight: 700,
          color: "headingOnDark",
        }),
        text("subline", {
          ...safe,
          height: 220,
          sizes: { max: 42, min: 28 },
          color: "headingOnDark",
        }),
      ],
      { top: logoBottom + 76, gap: 28 },
    );

    const bottom = stack(
      [button({ ...safe, height: 96, size: 38, color: "accent", align: "left" })],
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
