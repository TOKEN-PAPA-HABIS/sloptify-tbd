import { mediaKindSchema } from "@visora/db/values/brand";
import { z } from "zod";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MIN_PAST_POSTS = 3;
export const MAX_PAST_POSTS = 10;
export const MAX_PRODUCT_PHOTOS = 60;

const imageTypes = ["image/png", "image/jpeg", "image/webp"];
const logoTypes = [...imageTypes, "image/svg+xml"];

/** What a user can upload, with the file types each kind accepts. */
export const uploadTypes = {
  logo: logoTypes,
  logo_variant: logoTypes,
  past_post: imageTypes,
  product_photo: imageTypes,
} as const;

export const uploadKindSchema = mediaKindSchema.extract([
  "logo",
  "logo_variant",
  "past_post",
  "product_photo",
]);
export type UploadKind = z.infer<typeof uploadKindSchema>;

/** `mime` and `sizeBytes` are what the browser reports; completing the upload checks the real file. */
export const uploadRequestSchema = z.object({
  kind: uploadKindSchema,
  mime: z.string().max(100),
  sizeBytes: z.int().positive(),
});

/** Send the file as the request body with exactly this method and these headers. */
export const uploadTargetSchema = z.object({
  uploadId: z.string(),
  url: z.string(),
  method: z.literal("PUT"),
  headers: z.record(z.string(), z.string()),
  expiresAt: z.date(),
});

export const mediaFileSchema = z.object({
  id: z.uuid(),
  kind: mediaKindSchema,
  mime: z.string(),
  width: z.int().positive(),
  height: z.int().positive(),
  sizeBytes: z.int().positive(),
  /** Short-lived; fetch the file again instead of storing it. */
  url: z.string(),
  createdAt: z.date(),
});
export type MediaFile = z.infer<typeof mediaFileSchema>;
