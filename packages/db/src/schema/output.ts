import { index, pgEnum, pgTable, primaryKey, text, uuid } from "drizzle-orm/pg-core";

import { asset, assetVersion, campaign } from "./campaign";
import { createdAt, id, timestamptz, updatedAt } from "./columns";

export const scheduledPostStatus = pgEnum("scheduled_post_status", ["scheduled", "posted"]);
export const exportFormat = pgEnum("export_format", ["png", "zip"]);
export const exportStatus = pgEnum("export_status", ["queued", "ready", "failed"]);

export const scheduledPost = pgTable(
  "scheduled_post",
  {
    id: id(),
    assetId: uuid("asset_id")
      .notNull()
      .unique()
      .references(() => asset.id, { onDelete: "cascade" }),
    scheduledAt: timestamptz("scheduled_at").notNull(),
    // Null for custom formats, which carry no channel.
    channel: text("channel"),
    status: scheduledPostStatus("status").default("scheduled").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("scheduled_post_scheduled_at_idx").on(table.scheduledAt)],
);

// `export` is a reserved word in TypeScript, so the table's identifier is `campaignExport`.
export const campaignExport = pgTable(
  "export",
  {
    id: id(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaign.id, { onDelete: "cascade" }),
    format: exportFormat("format").notNull(),
    // Null until the worker has stored the file.
    storageKey: text("storage_key"),
    status: exportStatus("status").default("queued").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("export_campaign_id_idx").on(table.campaignId)],
);

export const exportItem = pgTable(
  "export_item",
  {
    exportId: uuid("export_id")
      .notNull()
      .references(() => campaignExport.id, { onDelete: "cascade" }),
    assetVersionId: uuid("asset_version_id")
      .notNull()
      .references(() => assetVersion.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.exportId, table.assetVersionId] }),
    index("export_item_asset_version_id_idx").on(table.assetVersionId),
  ],
);

// Shared by all brands: the key hashes the prompt, provider, model and size.
export const backgroundCache = pgTable("background_cache", {
  promptHash: text("prompt_hash").primaryKey(),
  provider: text("provider").notNull(),
  model: text("model").notNull(),
  storageKey: text("storage_key").notNull(),
  createdAt: createdAt(),
});
