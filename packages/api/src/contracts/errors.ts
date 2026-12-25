import type { ErrorMap } from "@orpc/server";
import { z } from "zod";

import { brandKitPartSchema, requiredFileSchema } from "./brand-kit";
import { MAX_PLAN_ITEMS } from "./campaign";
import { MAX_PAST_POSTS, MAX_PRODUCT_PHOTOS, MAX_UPLOAD_BYTES } from "./media";

/**
 * The error codes a screen can react to. A procedure lists the ones it throws with `.errors()`.
 * Messages are for developers; the UI translates the code.
 */
export const errors = {
  BRAND_REQUIRED: { status: 409, message: "Save the brand profile first" },

  FILE_TOO_BIG: { status: 413, message: `A file can be at most ${MAX_UPLOAD_BYTES} bytes` },
  UNSUPPORTED_FILE: { status: 415, message: "Not an image type this upload accepts" },
  TOO_MANY_PAST_POSTS: { status: 409, message: `A brand has at most ${MAX_PAST_POSTS} past posts` },
  TOO_MANY_PRODUCT_PHOTOS: {
    status: 409,
    message: `A brand has at most ${MAX_PRODUCT_PHOTOS} product photos`,
  },
  UPLOAD_NOT_FOUND: { status: 404, message: "The upload expired or no file was sent" },
  MEDIA_NOT_FOUND: { status: 404, message: "No such file in this brand" },
  MEDIA_IN_USE: { status: 409, message: "A brand kit version uses this file" },

  FILES_MISSING: {
    status: 409,
    message: "Reading needs a logo and enough past posts",
    data: z.object({ missing: z.array(requiredFileSchema) }),
  },
  READ_ACTIVE: { status: 409, message: "The agent is reading, paused or waiting for an approval" },
  BRAND_KIT_APPROVED: { status: 409, message: "The brand already has an approved brand kit" },
  NO_PROPOSAL: { status: 409, message: "There is no proposed brand kit to read again" },
  REREAD_LIMIT: { status: 429, message: "No re-reads left today" },
  BRAND_KIT_NOT_CURRENT: { status: 409, message: "A newer brand kit version exists" },
  BRAND_KIT_INCOMPLETE: {
    status: 409,
    message: "The brand kit still misses a font or logo",
    data: z.object({ missing: z.array(brandKitPartSchema) }),
  },

  BRAND_KIT_REQUIRED: { status: 409, message: "Approve a brand kit first" },
  CAMPAIGN_LIMIT: { status: 429, message: "No campaigns left this month" },
  CAMPAIGN_NOT_FOUND: { status: 404, message: "No such campaign in this brand" },
  CAMPAIGN_NOT_FAILED: { status: 409, message: "Only a failed plan can be tried again" },
  PLAN_NOT_IN_REVIEW: { status: 409, message: "The plan is not waiting for an approval" },
  PLAN_ITEM_NOT_FOUND: { status: 404, message: "No such item in this plan" },
  PLAN_FULL: { status: 409, message: `A plan has at most ${MAX_PLAN_ITEMS} items` },
  PLAN_EMPTY: { status: 409, message: "A plan needs at least one item" },
  PLAN_CHANGE_LIMIT: { status: 429, message: "No change requests left for this plan" },
  PRODUCT_NOT_FOUND: { status: 404, message: "No such product in this brand" },
  PHOTO_IN_USE: { status: 409, message: "Another product already has this photo" },
  PUBLISH_TIME_PAST: { status: 400, message: "The publish time is in the past" },

  APPROVAL_NOT_FOUND: { status: 404, message: "No such approval in this brand" },
  ALREADY_DECIDED: { status: 409, message: "This approval already has a decision" },

  RUN_NOT_FOUND: { status: 404, message: "No such agent run in this brand" },
  RUN_NOT_PAUSED: { status: 409, message: "Only a paused run can be resumed" },
} as const satisfies ErrorMap;

/** The entries of `errors` a procedure throws. */
export function pickErrors<Code extends keyof typeof errors>(...codes: Code[]) {
  return Object.fromEntries(codes.map((code) => [code, errors[code]])) as Pick<typeof errors, Code>;
}
