CREATE TYPE "agent_run_kind" AS ENUM('brand_kit', 'campaign', 'revision');--> statement-breakpoint
CREATE TYPE "agent_run_status" AS ENUM('queued', 'running', 'waiting_approval', 'paused', 'done', 'failed');--> statement-breakpoint
CREATE TYPE "agent_step_status" AS ENUM('running', 'ok', 'error');--> statement-breakpoint
CREATE TYPE "approval_decision" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "approval_kind" AS ENUM('brand_kit', 'plan', 'asset');--> statement-breakpoint
CREATE TYPE "brand_kit_source" AS ENUM('agent', 'user');--> statement-breakpoint
CREATE TYPE "brand_kit_status" AS ENUM('proposed', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "media_kind" AS ENUM('logo', 'product_photo', 'place_photo', 'past_post', 'asset_render');--> statement-breakpoint
CREATE TYPE "asset_status" AS ENUM('planned', 'generating', 'qc_failed', 'ready', 'approved', 'rejected', 'discarded');--> statement-breakpoint
CREATE TYPE "asset_version_reason" AS ENUM('initial', 'auto_fix', 'revision', 'edit');--> statement-breakpoint
CREATE TYPE "content_language" AS ENUM('id', 'en');--> statement-breakpoint
CREATE TYPE "export_format" AS ENUM('png', 'zip');--> statement-breakpoint
CREATE TYPE "export_status" AS ENUM('queued', 'ready', 'failed');--> statement-breakpoint
CREATE TYPE "scheduled_post_status" AS ENUM('scheduled', 'posted');--> statement-breakpoint
CREATE TABLE "agent_run" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"brand_id" uuid NOT NULL,
	"campaign_id" uuid,
	"asset_id" uuid,
	"kind" "agent_run_kind" NOT NULL,
	"status" "agent_run_status" DEFAULT 'queued'::"agent_run_status" NOT NULL,
	"messages" jsonb DEFAULT '[]' NOT NULL,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "agent_run_subject_matches_kind" CHECK (("kind" = 'brand_kit') = ("campaign_id" is null) and ("kind" = 'revision') = ("asset_id" is not null))
);
--> statement-breakpoint
CREATE TABLE "agent_step" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"run_id" uuid NOT NULL,
	"seq" integer NOT NULL,
	"tool" text NOT NULL,
	"input" jsonb,
	"output" jsonb,
	"status" "agent_step_status" DEFAULT 'running'::"agent_step_status" NOT NULL,
	"duration_ms" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "agent_step_run_id_seq_unique" UNIQUE("run_id","seq")
);
--> statement-breakpoint
CREATE TABLE "approval" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"kind" "approval_kind" NOT NULL,
	"brand_kit_id" uuid,
	"campaign_id" uuid,
	"asset_version_id" uuid,
	"agent_run_id" uuid,
	"decision" "approval_decision" DEFAULT 'pending'::"approval_decision" NOT NULL,
	"note" text,
	"quick_reasons" text[] DEFAULT '{}'::text[] NOT NULL,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "approval_subject_matches_kind" CHECK (("kind" = 'brand_kit') = ("brand_kit_id" is not null) and ("kind" = 'plan') = ("campaign_id" is not null) and ("kind" = 'asset') = ("asset_version_id" is not null)),
	CONSTRAINT "approval_decided_at_matches_decision" CHECK (("decision" = 'pending') = ("decided_at" is null))
);
--> statement-breakpoint
CREATE TABLE "brand" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"owner_user_id" text NOT NULL UNIQUE,
	"name" text NOT NULL,
	"category" text,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "brand_kit" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"brand_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"status" "brand_kit_status" DEFAULT 'proposed'::"brand_kit_status" NOT NULL,
	"source" "brand_kit_source" NOT NULL,
	"palette" jsonb NOT NULL,
	"fonts" jsonb NOT NULL,
	"logo_dark_media_id" uuid,
	"logo_light_media_id" uuid,
	"tone" jsonb NOT NULL,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "brand_kit_brand_id_version_unique" UNIQUE("brand_id","version")
);
--> statement-breakpoint
CREATE TABLE "media" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"brand_id" uuid NOT NULL,
	"kind" "media_kind" NOT NULL,
	"storage_key" text NOT NULL,
	"cutout_key" text,
	"mime" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"size_bytes" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "media_cutout_product_photo_only" CHECK ("cutout_key" is null or "kind" = 'product_photo')
);
--> statement-breakpoint
CREATE TABLE "product" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"brand_id" uuid NOT NULL,
	"photo_media_id" uuid NOT NULL UNIQUE,
	"name" text NOT NULL,
	"price_idr" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_price_idr_not_negative" CHECK ("price_idr" >= 0)
);
--> statement-breakpoint
CREATE TABLE "asset" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"campaign_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"title" text NOT NULL,
	"format_key" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"publish_at" timestamp with time zone,
	"caption" text,
	"copy" jsonb NOT NULL,
	"layout_key" text,
	"product_id" uuid,
	"status" "asset_status" DEFAULT 'planned'::"asset_status" NOT NULL,
	"current_version_id" uuid,
	"revision_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "asset_version" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"asset_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"reason" "asset_version_reason" NOT NULL,
	"design_doc" jsonb NOT NULL,
	"render_media_id" uuid UNIQUE,
	"qc_score" integer,
	"qc_report" jsonb,
	"qc_passed" boolean,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "asset_version_asset_id_version_unique" UNIQUE("asset_id","version")
);
--> statement-breakpoint
CREATE TABLE "campaign" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"brand_id" uuid NOT NULL,
	"brand_kit_id" uuid NOT NULL,
	"goal" text NOT NULL,
	"name" text,
	"period_start" date,
	"period_end" date,
	"plan" jsonb,
	"replan_count" integer DEFAULT 0 NOT NULL,
	"content_language" "content_language" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_period_order" CHECK ("period_end" >= "period_start")
);
--> statement-breakpoint
CREATE TABLE "background_cache" (
	"prompt_hash" text PRIMARY KEY,
	"provider" text NOT NULL,
	"model" text NOT NULL,
	"storage_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "export" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"campaign_id" uuid NOT NULL,
	"format" "export_format" NOT NULL,
	"storage_key" text,
	"status" "export_status" DEFAULT 'queued'::"export_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "export_item" (
	"export_id" uuid,
	"asset_version_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "export_item_pkey" PRIMARY KEY("export_id","asset_version_id")
);
--> statement-breakpoint
CREATE TABLE "scheduled_post" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"asset_id" uuid NOT NULL UNIQUE,
	"scheduled_at" timestamp with time zone NOT NULL,
	"channel" text,
	"status" "scheduled_post_status" DEFAULT 'scheduled'::"scheduled_post_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "display_language" text DEFAULT 'id' NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "content_language" text DEFAULT 'id' NOT NULL;--> statement-breakpoint
CREATE INDEX "agent_run_brand_id_idx" ON "agent_run" ("brand_id");--> statement-breakpoint
CREATE INDEX "agent_run_campaign_id_idx" ON "agent_run" ("campaign_id");--> statement-breakpoint
CREATE INDEX "agent_run_asset_id_idx" ON "agent_run" ("asset_id");--> statement-breakpoint
CREATE INDEX "approval_brand_kit_id_idx" ON "approval" ("brand_kit_id");--> statement-breakpoint
CREATE INDEX "approval_campaign_id_idx" ON "approval" ("campaign_id");--> statement-breakpoint
CREATE INDEX "approval_asset_version_id_idx" ON "approval" ("asset_version_id");--> statement-breakpoint
CREATE INDEX "approval_agent_run_id_idx" ON "approval" ("agent_run_id");--> statement-breakpoint
CREATE INDEX "media_brand_id_kind_idx" ON "media" ("brand_id","kind");--> statement-breakpoint
CREATE INDEX "product_brand_id_idx" ON "product" ("brand_id");--> statement-breakpoint
CREATE INDEX "asset_campaign_id_position_idx" ON "asset" ("campaign_id","position");--> statement-breakpoint
CREATE INDEX "campaign_brand_id_created_at_idx" ON "campaign" ("brand_id","created_at");--> statement-breakpoint
CREATE INDEX "export_campaign_id_idx" ON "export" ("campaign_id");--> statement-breakpoint
CREATE INDEX "export_item_asset_version_id_idx" ON "export_item" ("asset_version_id");--> statement-breakpoint
CREATE INDEX "scheduled_post_scheduled_at_idx" ON "scheduled_post" ("scheduled_at");--> statement-breakpoint
ALTER TABLE "agent_run" ADD CONSTRAINT "agent_run_brand_id_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brand"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "agent_run" ADD CONSTRAINT "agent_run_campaign_id_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaign"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "agent_run" ADD CONSTRAINT "agent_run_asset_id_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "asset"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "agent_step" ADD CONSTRAINT "agent_step_run_id_agent_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "agent_run"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "approval" ADD CONSTRAINT "approval_brand_kit_id_brand_kit_id_fkey" FOREIGN KEY ("brand_kit_id") REFERENCES "brand_kit"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "approval" ADD CONSTRAINT "approval_campaign_id_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaign"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "approval" ADD CONSTRAINT "approval_asset_version_id_asset_version_id_fkey" FOREIGN KEY ("asset_version_id") REFERENCES "asset_version"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "approval" ADD CONSTRAINT "approval_agent_run_id_agent_run_id_fkey" FOREIGN KEY ("agent_run_id") REFERENCES "agent_run"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "approval" ADD CONSTRAINT "approval_decided_by_user_id_fkey" FOREIGN KEY ("decided_by") REFERENCES "user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "brand" ADD CONSTRAINT "brand_owner_user_id_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "brand_kit" ADD CONSTRAINT "brand_kit_brand_id_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brand"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "brand_kit" ADD CONSTRAINT "brand_kit_logo_dark_media_id_media_id_fkey" FOREIGN KEY ("logo_dark_media_id") REFERENCES "media"("id");--> statement-breakpoint
ALTER TABLE "brand_kit" ADD CONSTRAINT "brand_kit_logo_light_media_id_media_id_fkey" FOREIGN KEY ("logo_light_media_id") REFERENCES "media"("id");--> statement-breakpoint
ALTER TABLE "media" ADD CONSTRAINT "media_brand_id_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brand"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_brand_id_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brand"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_photo_media_id_media_id_fkey" FOREIGN KEY ("photo_media_id") REFERENCES "media"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "asset" ADD CONSTRAINT "asset_campaign_id_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaign"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "asset" ADD CONSTRAINT "asset_product_id_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "asset" ADD CONSTRAINT "asset_current_version_id_asset_version_id_fkey" FOREIGN KEY ("current_version_id") REFERENCES "asset_version"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "asset_version" ADD CONSTRAINT "asset_version_asset_id_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "asset"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "asset_version" ADD CONSTRAINT "asset_version_render_media_id_media_id_fkey" FOREIGN KEY ("render_media_id") REFERENCES "media"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "campaign" ADD CONSTRAINT "campaign_brand_id_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brand"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "campaign" ADD CONSTRAINT "campaign_brand_kit_id_brand_kit_id_fkey" FOREIGN KEY ("brand_kit_id") REFERENCES "brand_kit"("id");--> statement-breakpoint
ALTER TABLE "export" ADD CONSTRAINT "export_campaign_id_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaign"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "export_item" ADD CONSTRAINT "export_item_export_id_export_id_fkey" FOREIGN KEY ("export_id") REFERENCES "export"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "export_item" ADD CONSTRAINT "export_item_asset_version_id_asset_version_id_fkey" FOREIGN KEY ("asset_version_id") REFERENCES "asset_version"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "scheduled_post" ADD CONSTRAINT "scheduled_post_asset_id_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "asset"("id") ON DELETE CASCADE;