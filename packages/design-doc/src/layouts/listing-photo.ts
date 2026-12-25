import type { Layout } from "../layout";

export const listingPhoto = {
  key: "listing-photo",
  format: "listing",
  photo: true,
  description:
    "Square split-column product layout. Logo, bold headline, subline, and call to action stack on the shaded left half while the cut-out product photo fills the full height of the right half. Suits marketplace listings, catalog cards, and square product posts.",
  arrange({ canvas, safe, background, fill, logo, text, button, photo, stack }) {
    const leftWidth = 456;
    const columnGap = 32;

    const top = stack(
      [
        logo("dark", { x: safe.x, y: safe.y, width: 240, height: 68 }),
        text("headline", {
          x: safe.x,
          width: leftWidth,
          height: 360,
          sizes: { max: 88, min: 38 },
          weight: 700,
          color: "headingOnDark",
        }),
        text("subline", {
          x: safe.x,
          width: leftWidth,
          height: 240,
          sizes: { max: 36, min: 28 },
          color: "headingOnDark",
        }),
      ],
      { top: safe.y, gap: 24 },
    );

    const bottom = stack(
      [
        button({
          x: safe.x,
          width: leftWidth,
          height: 92,
          size: 34,
          color: "accent",
          align: "left",
        }),
      ],
      { bottom: safe.y + safe.height, gap: 0 },
    );

    const photoX = safe.x + leftWidth + columnGap;

    return [
      ...background("mainBackground"),
      ...fill({ ...canvas, width: Math.min(photoX + 172, canvas.width) }, "mainBackground", {
        opacity: 0.88,
        fade: { to: "right", length: 180 },
      }),
      ...photo({
        x: photoX,
        y: safe.y,
        width: safe.width - leftWidth - columnGap,
        height: safe.height,
      }),
      ...top.layers,
      ...bottom.layers,
    ];
  },
} as const satisfies Layout;
