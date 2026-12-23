CREATE TYPE "brand_category" AS ENUM('food_drink', 'fashion', 'beauty', 'crafts', 'services', 'other');--> statement-breakpoint
ALTER TYPE "media_kind" ADD VALUE 'logo_variant' BEFORE 'product_photo';--> statement-breakpoint
ALTER TABLE "brand" ADD COLUMN "city" text NOT NULL;--> statement-breakpoint
ALTER TABLE "brand" ADD COLUMN "main_customer" text NOT NULL;--> statement-breakpoint
ALTER TABLE "brand" DROP COLUMN "description";--> statement-breakpoint
ALTER TABLE "brand" ALTER COLUMN "category" SET DATA TYPE "brand_category" USING "category"::"brand_category";--> statement-breakpoint
ALTER TABLE "brand" ALTER COLUMN "category" SET NOT NULL;