ALTER TABLE "media" ADD COLUMN "cutout_width" integer;--> statement-breakpoint
ALTER TABLE "media" ADD COLUMN "cutout_height" integer;--> statement-breakpoint
ALTER TABLE "media" ADD CONSTRAINT "media_cutout_has_size" CHECK (num_nulls("cutout_key", "cutout_width", "cutout_height") in (0, 3));