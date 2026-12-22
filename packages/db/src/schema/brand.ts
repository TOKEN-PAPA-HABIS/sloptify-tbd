import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { createdAt, id, timestamptz, updatedAt } from "./columns";

export type PaletteColor = {
  hex: string;
  name: string;
  role: string;
  /** Percentage of a design this colour should cover. */
  share: number;
};

export type BrandFonts = { heading: string; body: string };

export type BrandTone = {
  tone: string;
  /** How the brand addresses its customers, e.g. "kamu". */
  address: string;
  emoji: string;
  avoid: string[];
};

export const brandKitStatus = pgEnum("brand_kit_status", ["proposed", "approved", "rejected"]);
export const brandKitSource = pgEnum("brand_kit_source", ["agent", "user"]);
export const mediaKind = pgEnum("media_kind", [
  "logo",
  "product_photo",
  "place_photo",
  "past_post",
  "asset_render",
]);

export const brand = pgTable("brand", {
  id: id(),
  // Unique: one brand per account (ADR 0006).
  ownerUserId: text("owner_user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category"),
  description: text("description"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const media = pgTable(
  "media",
  {
    id: id(),
    brandId: uuid("brand_id")
      .notNull()
      .references(() => brand.id, { onDelete: "cascade" }),
    kind: mediaKind("kind").notNull(),
    storageKey: text("storage_key").notNull(),
    cutoutKey: text("cutout_key"),
    mime: text("mime").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("media_brand_id_kind_idx").on(table.brandId, table.kind),
    check(
      "media_cutout_product_photo_only",
      sql`${table.cutoutKey} is null or ${table.kind} = 'product_photo'`,
    ),
  ],
);

export const brandKit = pgTable(
  "brand_kit",
  {
    id: id(),
    brandId: uuid("brand_id")
      .notNull()
      .references(() => brand.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    status: brandKitStatus("status").default("proposed").notNull(),
    source: brandKitSource("source").notNull(),
    palette: jsonb("palette").$type<PaletteColor[]>().notNull(),
    fonts: jsonb("fonts").$type<BrandFonts>().notNull(),
    // No onDelete: a logo that a kit version uses cannot be removed from Media.
    logoDarkMediaId: uuid("logo_dark_media_id").references(() => media.id),
    logoLightMediaId: uuid("logo_light_media_id").references(() => media.id),
    tone: jsonb("tone").$type<BrandTone>().notNull(),
    approvedAt: timestamptz("approved_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [unique("brand_kit_brand_id_version_unique").on(table.brandId, table.version)],
);

export const product = pgTable(
  "product",
  {
    id: id(),
    brandId: uuid("brand_id")
      .notNull()
      .references(() => brand.id, { onDelete: "cascade" }),
    // Cascades: a product is its photo plus a name and price.
    photoMediaId: uuid("photo_media_id")
      .notNull()
      .unique()
      .references(() => media.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    priceIdr: integer("price_idr"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("product_brand_id_idx").on(table.brandId),
    check("product_price_idr_not_negative", sql`${table.priceIdr} >= 0`),
  ],
);
