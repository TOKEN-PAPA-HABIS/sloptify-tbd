import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

import { brand, brandKit, media, product } from "./brand";
import { createdAt, id, timestamptz, updatedAt } from "./columns";

export type PlanSummary = {
  audience: string;
  keyMessage: string;
  cta: string;
  tone: string;
};

/** The text inside the image. Prices only ever appear within these strings. */
export type AssetCopy = { headline: string; subline?: string; cta?: string };

export const contentLanguage = pgEnum("content_language", ["id", "en"]);
export const assetStatus = pgEnum("asset_status", [
  "planned",
  "generating",
  "qc_failed",
  "ready",
  "approved",
  "rejected",
  "discarded",
]);
export const assetVersionReason = pgEnum("asset_version_reason", [
  "initial",
  "auto_fix",
  "revision",
  "edit",
]);

export const campaign = pgTable(
  "campaign",
  {
    id: id(),
    brandId: uuid("brand_id")
      .notNull()
      .references(() => brand.id, { onDelete: "cascade" }),
    // The version active when the campaign started (ADR 0005).
    brandKitId: uuid("brand_kit_id")
      .notNull()
      .references(() => brandKit.id),
    goal: text("goal").notNull(),
    // Null until the agent proposes the plan.
    name: text("name"),
    periodStart: date("period_start", { mode: "string" }),
    periodEnd: date("period_end", { mode: "string" }),
    plan: jsonb("plan").$type<PlanSummary>(),
    replanCount: integer("replan_count").default(0).notNull(),
    contentLanguage: contentLanguage("content_language").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("campaign_brand_id_created_at_idx").on(table.brandId, table.createdAt),
    check("campaign_period_order", sql`${table.periodEnd} >= ${table.periodStart}`),
  ],
);

export const asset = pgTable(
  "asset",
  {
    id: id(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaign.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    formatKey: text("format_key").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    publishAt: timestamptz("publish_at"),
    caption: text("caption"),
    copy: jsonb("copy").$type<AssetCopy>().notNull(),
    // Null until the agent picks a layout for the first render.
    layoutKey: text("layout_key"),
    productId: uuid("product_id").references(() => product.id, { onDelete: "set null" }),
    status: assetStatus("status").default("planned").notNull(),
    currentVersionId: uuid("current_version_id").references((): AnyPgColumn => assetVersion.id, {
      onDelete: "set null",
    }),
    revisionCount: integer("revision_count").default(0).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("asset_campaign_id_position_idx").on(table.campaignId, table.position)],
);

export const assetVersion = pgTable(
  "asset_version",
  {
    id: id(),
    assetId: uuid("asset_id")
      .notNull()
      .references(() => asset.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    reason: assetVersionReason("reason").notNull(),
    // Typed by the Zod DesignDoc once packages/design-doc exists.
    designDoc: jsonb("design_doc").notNull(),
    // Set null, not restrict: deleting a brand removes its media before its asset versions.
    renderMediaId: uuid("render_media_id")
      .unique()
      .references(() => media.id, { onDelete: "set null" }),
    // Null until the brand check has run on this version.
    qcScore: integer("qc_score"),
    qcReport: jsonb("qc_report"),
    qcPassed: boolean("qc_passed"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [unique("asset_version_asset_id_version_unique").on(table.assetId, table.version)],
);
