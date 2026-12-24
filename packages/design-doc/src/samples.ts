import type { DesignBrand } from "./layout";
import type { AssetCopy, DesignContent } from "./schema";

// Invented content to try a Layout with. The tests and the /design gallery use it.

/** `long` is the longest copy that every **Layout** has to hold in every font. */
export const sampleCopies = {
  short: { headline: "Kopi Susu Senja", subline: "Mulai Rp15.000", cta: "Pesan sekarang" },
  long: {
    headline: "Diskon 20% semua kopi susu untuk teman begadang akhir semester",
    subline:
      "Berlaku Senin sampai Jumat, 24–28 Desember, di semua cabang Bogor dan lewat Shopee Food. Mulai Rp15.000.",
    cta: "Pesan sebelum kehabisan",
  },
  headlineOnly: { headline: "Buka lagi besok pagi" },
} satisfies Record<string, AssetCopy>;

export const samplePhoto: NonNullable<DesignContent["photo"]> = {
  mediaId: "00000000-0000-4000-8000-000000000001",
  width: 900,
  height: 1200,
};

export const sampleBrand: DesignBrand = {
  palette: {
    mainBackground: { hex: "#2B1B12" },
    secondaryBackground: { hex: "#6B4226" },
    accent: { hex: "#E8833A" },
    headingOnDark: { hex: "#F5E6CC" },
    lightBackground: { hex: "#FBF4E8" },
  },
  fonts: { heading: "fraunces", body: "plus-jakarta-sans" },
  logos: { onDark: { width: 1024, height: 1024 }, onLight: { width: 1024, height: 1024 } },
};
