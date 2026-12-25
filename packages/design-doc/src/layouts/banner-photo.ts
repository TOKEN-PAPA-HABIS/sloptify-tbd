import type { Layout } from "../layout";

export const bannerPhoto = {
  key: "banner-photo",
  format: "banner",
  photo: true,
  description:
    "Wide landscape banner with a large product photo on the right. Logo, headline, subline, and call to action sit cleanly on the shaded left side. Suits web headers, store banners, and link previews featuring one product.",
  arrange({ canvas, safe, background, fill, logo, text, button, photo, stack }) {
    const leftWidth = 680;
    const columnGap = 28;

    const top = stack(
      [
        logo("dark", { x: safe.x, y: safe.y, width: 200, height: 48 }),
        text("headline", {
          x: safe.x,
          width: leftWidth,
          height: 165,
          sizes: { max: 68, min: 32 },
          weight: 700,
          color: "headingOnDark",
        }),
        text("subline", {
          x: safe.x,
          width: leftWidth,
          height: 185,
          sizes: { max: 32, min: 28 },
          color: "headingOnDark",
        }),
      ],
      { top: safe.y, gap: 12 },
    );

    const bottom = stack(
      [
        button({
          x: safe.x,
          width: leftWidth,
          height: 74,
          size: 32,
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
