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
  /** Longer than a **Layout** can hold, to see what happens then. */
  tooLong: {
    headline:
      "Promo akhir tahun untuk semua pelanggan setia yang sudah menemani dari awal buka, diskon sampai 50% untuk semua menu kopi, teh dan camilan selama persediaan masih ada, jangan sampai kehabisan ya",
  },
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

/** A second brand that has little in common with the first: bright, round and with a wide logo. */
export const sampleBrightBrand: DesignBrand = {
  palette: {
    mainBackground: { hex: "#8E2F55" },
    secondaryBackground: { hex: "#F4A6C0" },
    accent: { hex: "#F7C948" },
    headingOnDark: { hex: "#FFF4F7" },
    lightBackground: { hex: "#FFF9F0" },
  },
  fonts: { heading: "baloo-2", body: "nunito" },
  logos: { onDark: { width: 1600, height: 500 }, onLight: { width: 1600, height: 500 } },
};
