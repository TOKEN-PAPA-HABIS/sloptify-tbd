import type { Layout } from "../layout";

/** The example to start a new **Layout** from; the steps are in docs/layouts.md. */
export const feedPhoto = {
  key: "feed-photo",
  format: "feed",
  photo: true,
  description:
    "Dark design. Logo and a large headline at the top, the product photo large in the middle, the call to action below it. Suits a promo or a launch of one product.",
  arrange({ canvas, safe, background, fill, logo, text, button, photo, stack }) {
    const top = stack(
      [
        logo("dark", { ...safe, width: 320, height: 96 }),
        text("headline", {
          ...safe,
          height: 290,
          sizes: { max: 116, min: 56 },
          weight: 700,
          color: "headingOnDark",
        }),
        text("subline", {
          ...safe,
          height: 150,
          sizes: { max: 42, min: 30 },
          color: "headingOnDark",
        }),
      ],
      { top: safe.y, gap: 28 },
    );
    const bottom = stack(
      [button({ ...safe, height: 100, size: 40, color: "accent", align: "center" })],
      { bottom: safe.y + safe.height, gap: 0 },
    );

    // The photo takes everything between the texts, so a short headline makes the product larger.
    const photoTop = top.bottom + 40;
    const photoBottom = bottom.layers.length > 0 ? bottom.top - 40 : bottom.bottom;
    return [
      ...background("mainBackground"),
      // Shade behind the texts, which only fades below them: the picture can have any colour.
      // Shade behind the texts, which only fades below them: the picture can have any colour.
      ...fill({ ...canvas, height: photoTop + 240 }, "mainBackground", {
        opacity: 0.8,
        fade: { to: "bottom", length: 240 },
      }),
      ...photo({ ...safe, y: photoTop, height: photoBottom - photoTop }),
      ...top.layers,
      ...bottom.layers,
    ];
  },
} as const satisfies Layout;
