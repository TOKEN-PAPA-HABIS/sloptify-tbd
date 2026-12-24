import type { Layout } from "../layout";

export const storyPhoto = {
  key: "story-photo",
  format: "story",
  photo: true,
  description:
    "Vertical story layout with a large centered product photo. Centered logo, headline, and subline sit cleanly below the top safe area, the product fills the middle, and the call to action anchors near the bottom safe area. Suits mobile product spotlights and flash promos.",
  arrange({ canvas, safe, background, fill, logo, text, button, photo, stack }) {
    const top = stack(
      [
        logo("dark", { ...safe, width: 280, height: 76 }, "center"),
        text("headline", {
          ...safe,
          height: 260,
          sizes: { max: 112, min: 52 },
          weight: 700,
          color: "headingOnDark",
          align: "center",
        }),
        text("subline", {
          ...safe,
          height: 170,
          sizes: { max: 40, min: 28 },
          color: "headingOnDark",
          align: "center",
        }),
      ],
      { top: safe.y, gap: 24 },
    );

    const bottom = stack(
      [button({ ...safe, height: 100, size: 38, color: "accent", align: "center" })],
      { bottom: safe.y + safe.height, gap: 0 },
    );

    const photoTop = top.bottom + 36;
    const photoBottom = bottom.layers.length > 0 ? bottom.top - 36 : bottom.bottom;

    return [
      ...background("mainBackground"),
      ...fill({ ...canvas, height: Math.min(photoTop + 200, canvas.height) }, "mainBackground", {
        opacity: 0.88,
        fade: { to: "bottom", length: 200 },
      }),
      ...photo({ ...safe, y: photoTop, height: photoBottom - photoTop }),
      ...top.layers,
      ...bottom.layers,
    ];
  },
} as const satisfies Layout;
