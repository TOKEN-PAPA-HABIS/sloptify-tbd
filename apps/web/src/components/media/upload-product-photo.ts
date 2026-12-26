import { ORPCError } from "@orpc/client";
import { MAX_UPLOAD_BYTES, uploadTypes } from "@visora/api/contracts/media";
import { MAX_PRICE_IDR } from "@visora/api/contracts/product";

import { client } from "@/utils/orpc";

export const PRODUCT_PHOTO_ACCEPT = uploadTypes.product_photo.join(",");

export type ProductFileError = "FILE_TOO_BIG" | "UNSUPPORTED_FILE";

export type ProductServerError =
  | "FILE_TOO_BIG"
  | "UNSUPPORTED_FILE"
  | "TOO_MANY_PRODUCT_PHOTOS"
  | "BRAND_REQUIRED"
  | "UPLOAD_NOT_FOUND"
  | "PHOTO_IN_USE"
  | "PRODUCT_NOT_FOUND"
  | "unknown";

const knownServerErrors = new Set<ProductServerError>([
  "FILE_TOO_BIG",
  "UNSUPPORTED_FILE",
  "TOO_MANY_PRODUCT_PHOTOS",
  "BRAND_REQUIRED",
  "UPLOAD_NOT_FOUND",
  "PHOTO_IN_USE",
  "PRODUCT_NOT_FOUND",
]);

/** Checks file size and MIME type before requesting a signed upload URL. */
export function validateProductPhotoFile(file: File): ProductFileError | null {
  if (file.size > MAX_UPLOAD_BYTES) return "FILE_TOO_BIG";
  if (!uploadTypes.product_photo.includes(file.type)) return "UNSUPPORTED_FILE";
  return null;
}

/** Uploads a product photo in three steps: requestUpload, PUT file, completeUpload. */
export async function uploadProductPhoto(file: File): Promise<string> {
  const target = await client.media.requestUpload({
    kind: "product_photo",
    mime: file.type,
    sizeBytes: file.size,
  });

  const response = await fetch(target.url, {
    method: target.method,
    headers: target.headers,
    body: file,
  });
  if (!response.ok) {
    throw new Error(`Upload failed (${response.status})`);
  }

  const uploaded = await client.media.completeUpload({ uploadId: target.uploadId });
  return uploaded.id;
}

/** Maps an oRPC or network error to a translation key under `products.errors`. */
export function toProductServerError(error: unknown): ProductServerError {
  if (
    error instanceof ORPCError &&
    error.defined &&
    knownServerErrors.has(error.code as ProductServerError)
  ) {
    return error.code as ProductServerError;
  }
  return "unknown";
}

export type PriceParseResult =
  | { ok: true; value: number | null }
  | { ok: false; reason: "invalid" | "tooHigh" };

/** Parses an optional rupiah input like "25000" or "25.000" into whole rupiah or null. */
export function parsePriceIdr(raw: string): PriceParseResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };

  const normalized = trimmed.replaceAll(/[.,\s]/g, "");
  if (!/^\d+$/.test(normalized)) return { ok: false, reason: "invalid" };

  const value = Number(normalized);
  if (!Number.isSafeInteger(value) || value <= 0) return { ok: false, reason: "invalid" };
  if (value > MAX_PRICE_IDR) return { ok: false, reason: "tooHigh" };

  return { ok: true, value };
}
