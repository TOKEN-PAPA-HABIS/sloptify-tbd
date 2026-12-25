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

import {
  type BrandFonts,
  type BrandTone,
  type Palette,
  type PhotoProblem,
  brandCategories,
  brandKitSources,
  brandKitStatuses,
  mediaKinds,
} from "../values/brand";
import { user } from "./auth";
import { createdAt, id, timestamptz, updatedAt } from "./columns";

export const brandCategory = pgEnum("brand_category", brandCategories);
export const brandKitStatus = pgEnum("brand_kit_status", brandKitStatuses);
export const brandKitSource = pgEnum("brand_kit_source", brandKitSources);
export const mediaKind = pgEnum("media_kind", mediaKinds);

export const brand = pgTable("brand", {
  id: id(),
  // Unique: one brand per account (ADR 0006).
  ownerUserId: text("owner_user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: brandCategory("category").notNull(),
  city: text("city").notNull(),
  mainCustomer: text("main_customer").notNull(),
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
    // The product without its surroundings, made by the worker.
    cutoutKey: text("cutout_key"),
    cutoutWidth: integer("cutout_width"),
    cutoutHeight: integer("cutout_height"),
    // What the Photo check found: null before it has run, an empty list when the photo passed.
    photoProblems: jsonb("photo_problems").$type<PhotoProblem[]>(),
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
      sql`num_nonnulls(${table.cutoutKey}, ${table.photoProblems}) = 0 or ${table.kind} = 'product_photo'`,
    ),
    check(
      "media_cutout_has_size",
      sql`num_nulls(${table.cutoutKey}, ${table.cutoutWidth}, ${table.cutoutHeight}) in (0, 3)`,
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
    palette: jsonb("palette").$type<Palette>().notNull(),
    fonts: jsonb("fonts").$type<BrandFonts>().notNull(),
    // No onDelete: a logo that a kit version uses cannot be removed from Media.
    logoOnDarkMediaId: uuid("logo_on_dark_media_id").references(() => media.id),
    logoOnLightMediaId: uuid("logo_on_light_media_id").references(() => media.id),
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
