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
  agentRunErrors,
  agentRunKinds,
  agentRunStatuses,
  agentStepStatuses,
  agentTools,
} from "../values/agent";
import { user } from "./auth";
import { brand, brandKit } from "./brand";
import { asset, assetVersion, campaign } from "./campaign";
import { createdAt, id, timestamptz, updatedAt } from "./columns";

export const agentRunKind = pgEnum("agent_run_kind", agentRunKinds);
export const agentRunStatus = pgEnum("agent_run_status", agentRunStatuses);
export const agentStepStatus = pgEnum("agent_step_status", agentStepStatuses);
export const approvalKind = pgEnum("approval_kind", ["brand_kit", "plan", "asset"]);
export const approvalDecision = pgEnum("approval_decision", ["pending", "approved", "rejected"]);

export const agentRun = pgTable(
  "agent_run",
  {
    id: id(),
    brandId: uuid("brand_id")
      .notNull()
      .references(() => brand.id, { onDelete: "cascade" }),
    campaignId: uuid("campaign_id").references(() => campaign.id, { onDelete: "cascade" }),
    assetId: uuid("asset_id").references(() => asset.id, { onDelete: "cascade" }),
    kind: agentRunKind("kind").notNull(),
    status: agentRunStatus("status").default("queued").notNull(),
    // AI SDK `ModelMessage[]`, the same for every model vendor; saved after every turn (ADR 0010).
    messages: jsonb("messages").$type<unknown[]>().default([]).notNull(),
    error: text("error", { enum: agentRunErrors }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("agent_run_brand_id_idx").on(table.brandId),
    index("agent_run_campaign_id_idx").on(table.campaignId),
    index("agent_run_asset_id_idx").on(table.assetId),
    check(
      "agent_run_subject_matches_kind",
      sql`(${table.kind} = 'brand_kit') = (${table.campaignId} is null) and (${table.kind} = 'revision') = (${table.assetId} is not null)`,
    ),
  ],
);

export const agentStep = pgTable(
  "agent_step",
  {
    id: id(),
    runId: uuid("run_id")
      .notNull()
      .references(() => agentRun.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull(),
    // The model's id for this call; links the step to `agent_run.messages`.
    toolCallId: text("tool_call_id").notNull(),
    tool: text("tool", { enum: agentTools }).notNull(),
    input: jsonb("input"),
    output: jsonb("output"),
    status: agentStepStatus("status").default("running").notNull(),
    durationMs: integer("duration_ms"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [unique("agent_step_run_id_seq_unique").on(table.runId, table.seq)],
);

export const approval = pgTable(
  "approval",
  {
    id: id(),
    kind: approvalKind("kind").notNull(),
    brandKitId: uuid("brand_kit_id").references(() => brandKit.id, { onDelete: "cascade" }),
    campaignId: uuid("campaign_id").references(() => campaign.id, { onDelete: "cascade" }),
    assetVersionId: uuid("asset_version_id").references(() => assetVersion.id, {
      onDelete: "cascade",
    }),
    agentRunId: uuid("agent_run_id").references(() => agentRun.id, { onDelete: "set null" }),
    decision: approvalDecision("decision").default("pending").notNull(),
    note: text("note"),
    quickReasons: text("quick_reasons").array().default([]).notNull(),
    decidedBy: text("decided_by").references(() => user.id, { onDelete: "set null" }),
    decidedAt: timestamptz("decided_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("approval_brand_kit_id_idx").on(table.brandKitId),
    index("approval_campaign_id_idx").on(table.campaignId),
    index("approval_asset_version_id_idx").on(table.assetVersionId),
    index("approval_agent_run_id_idx").on(table.agentRunId),
    check(
      "approval_subject_matches_kind",
      sql`(${table.kind} = 'brand_kit') = (${table.brandKitId} is not null) and (${table.kind} = 'plan') = (${table.campaignId} is not null) and (${table.kind} = 'asset') = (${table.assetVersionId} is not null)`,
    ),
    check(
      "approval_decided_at_matches_decision",
      sql`(${table.decision} = 'pending') = (${table.decidedAt} is null)`,
    ),
  ],
);
