import type { Layout } from "../layout";

/** The example to start a new **Layout** from; the steps are in docs/layouts.md. */
export const feedPhoto = {
  key: "feed-photo",
  format: "feed",
  photo: true,
  description:
    "Dark vertical feed post with a large product photo beside the copy. Logo and bold headline sit at the top, subline and call to action stack on the left, and the product fills the right side. Suits a single-product promo or launch.",
  arrange({ canvas, safe, background, fill, logo, text, button, photo, stack }) {
    const top = stack(
      [
        logo("dark", { ...safe, width: 260, height: 68 }),
        text("headline", {
          ...safe,
          height: 220,
          sizes: { max: 108, min: 48 },
          weight: 700,
          color: "headingOnDark",
        }),
      ],
      { top: safe.y, gap: 20 },
    );

    const bodyTop = top.bottom + 36;
    const bodyHeight = safe.y + safe.height - bodyTop;
    const leftWidth = 420;
    const subline = text("subline", {
      x: safe.x,
      width: leftWidth,
      height: 420,
      sizes: { max: 40, min: 28 },
      color: "headingOnDark",
    });
    const cta = button({
      x: safe.x,
      width: leftWidth,
      height: 96,
      size: 36,
      color: "accent",
      align: "left",
    });
    const left = stack([subline, cta], { top: bodyTop, gap: 36 });

    const sublineLayer = left.layers.find(
      (layer) => layer.type === "text" && layer.slot === "subline",
    );
    const sublineBackdrop = sublineLayer
      ? fill(
          {
            x: safe.x - 24,
            y: sublineLayer.y - 20,
            width: leftWidth + 48,
            height: sublineLayer.height + 40,
          },
          "mainBackground",
          { opacity: 0.88, radius: 24 },
        )
      : [];

    // When there is no subline or CTA, the product photo takes the full width below the headline.
    const photoBox =
      left.layers.length > 0
        ? {
            x: safe.x + leftWidth + 32,
            y: bodyTop,
            width: safe.width - leftWidth - 32,
            height: bodyHeight,
          }
        : { x: safe.x, y: bodyTop, width: safe.width, height: bodyHeight };

    return [
      ...background("mainBackground"),
      // Shade behind the logo and headline, fading below them so the product and bottom edges stay clear.
      ...fill(
        { ...canvas, height: Math.min(top.bottom + 200, canvas.height - 80) },
        "mainBackground",
        {
          opacity: 0.88,
          fade: { to: "bottom", length: 180 },
        },
      ),
      ...sublineBackdrop,
      ...photo(photoBox),
      ...top.layers,
      ...left.layers,
    ];
  },
} as const satisfies Layout;
