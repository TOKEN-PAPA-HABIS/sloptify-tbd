import type { Layout } from "../layout";

export const storyText = {
  key: "story-text",
  format: "story",
  photo: false,
  description:
    "Centered typographic vertical story without a product photo. Logo and accent bar sit at the top safe area, bold centered headline and subline command the middle, and a call-to-action button sits above the bottom safe area. Suits announcements, reminders, and text-only promos.",
  arrange({ canvas, safe, background, fill, logo, text, button, stack }) {
    const logoLayers = logo("dark", { ...safe, height: 80 }, "center");
    const logoBottom =
      logoLayers.length > 0
        ? Math.max(...logoLayers.map((layer) => layer.y + layer.height))
        : safe.y;

    const accentBar = fill(
      { x: Math.round(canvas.width / 2 - 48), y: logoBottom + 44, width: 96, height: 10 },
      "accent",
      { radius: 5 },
    );

    const copy = stack(
      [
        text("headline", {
          ...safe,
          height: 480,
          sizes: { max: 120, min: 56 },
          weight: 700,
          color: "headingOnDark",
          align: "center",
        }),
        text("subline", {
          ...safe,
          height: 280,
          sizes: { max: 44, min: 30 },
          color: "headingOnDark",
          align: "center",
        }),
      ],
      { top: logoBottom + 100, gap: 36 },
    );

    const bottom = stack(
      [button({ ...safe, height: 104, size: 40, color: "accent", align: "center" })],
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
