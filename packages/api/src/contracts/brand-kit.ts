import { brandKitToolSchema } from "@visora/db/values/agent";
import {
  type BrandFonts,
  brandFontsSchema,
  brandKitSourceSchema,
  brandKitStatusSchema,
  brandToneSchema,
  hexColorSchema,
  paletteSchema,
} from "@visora/db/values/brand";
import { z } from "zod";

import { agentRunProgressSchema } from "./agent-run";
import { completeFontsSchema, paletteInputSchema } from "./brand";
import { MIN_PAST_POSTS, mediaFileSchema } from "./media";

export const MAX_REREADS_PER_DAY = 3;

/** What a **Brand kit** can still lack. It cannot be approved until nothing is missing. */
export const brandKitPartSchema = z.enum(["logoOnDark", "logoOnLight", "headingFont", "bodyFont"]);
export type BrandKitPart = z.infer<typeof brandKitPartSchema>;

export function missingParts(kit: {
  logoOnDark: unknown;
  logoOnLight: unknown;
  fonts: BrandFonts;
}): BrandKitPart[] {
  const missing: BrandKitPart[] = [];
  if (!kit.logoOnDark) missing.push("logoOnDark");
  if (!kit.logoOnLight) missing.push("logoOnLight");
  if (!kit.fonts.heading) missing.push("headingFont");
  if (!kit.fonts.body) missing.push("bodyFont");
  return missing;
}

/** What the agent needs before it can read a brand. */
export const requiredFileSchema = z.enum(["logo", "past_posts"]);

export function missingFiles(files: { hasLogo: boolean; pastPostCount: number }) {
  const missing: z.infer<typeof requiredFileSchema>[] = [];
  if (!files.hasLogo) missing.push("logo");
  if (files.pastPostCount < MIN_PAST_POSTS) missing.push("past_posts");
  return missing;
}

export const brandKitSchema = z.object({
  id: z.uuid(),
  version: z.int().positive(),
  status: brandKitStatusSchema,
  source: brandKitSourceSchema,
  palette: paletteSchema,
  fonts: brandFontsSchema,
  tone: brandToneSchema,
  /** The logo to put on a dark background. */
  logoOnDark: mediaFileSchema.nullable(),
  /** The logo to put on a light background. */
  logoOnLight: mediaFileSchema.nullable(),
  missing: z.array(brandKitPartSchema),
  approvedAt: z.date().nullable(),
});
export type BrandKit = z.infer<typeof brandKitSchema>;

const pastPostCount = z.int().nonnegative();

/**
 * Where the brand is on the way to an approved **Brand kit**. The server derives it from what
 * exists, so the page shows the screen for `state` and keeps no progress of its own.
 */
export const brandKitStateSchema = z.discriminatedUnion("state", [
  /** No **Brand** yet: step 1. */
  z.object({ state: z.literal("profile") }),
  /** Step 2. Reading can start once `missing` is empty. */
  z.object({
    state: z.literal("upload"),
    pastPostCount,
    missing: z.array(requiredFileSchema),
  }),
  /** The agent is reading. Poll while in this state. */
  z.object({
    state: z.literal("reading"),
    pastPostCount,
    run: agentRunProgressSchema,
    stage: brandKitToolSchema,
    /** Results the page can already show; null until the agent has them. */
    found: z.object({
      logoOnDark: mediaFileSchema.nullable(),
      logoOnLight: mediaFileSchema.nullable(),
      colors: z
        .array(z.object({ hex: hexColorSchema, share: z.number().min(0).max(100) }))
        .nullable(),
    }),
  }),
  /** Continue with `agentRun.resume` or `brandKit.createManually`. */
  z.object({ state: z.literal("paused"), run: agentRunProgressSchema }),
  /** Continue with `brandKit.startReading` or `brandKit.createManually`. */
  z.object({ state: z.literal("failed"), run: agentRunProgressSchema }),
  /** A proposal is waiting for its **Approval**. */
  z.object({
    state: z.literal("review"),
    pastPostCount,
    brandKit: brandKitSchema,
    approvalId: z.uuid(),
    rereadsLeft: z.int().min(0).max(MAX_REREADS_PER_DAY),
  }),
  z.object({ state: z.literal("approved"), pastPostCount, brandKit: brandKitSchema }),
]);
export type BrandKitState = z.infer<typeof brandKitStateSchema>;

/** Only the parts that changed; each part replaces the saved one. */
export const saveBrandKitSchema = z.object({
  /** The version the user was looking at. */
  brandKitId: z.uuid(),
  palette: paletteInputSchema.optional(),
  fonts: brandFontsSchema.optional(),
  tone: brandToneSchema.optional(),
  logoOnDarkMediaId: z.uuid().optional(),
  logoOnLightMediaId: z.uuid().optional(),
});

/** Everything is required, because the result is approved at once. Both logos may be the same file. */
export const createBrandKitSchema = z.object({
  palette: paletteInputSchema,
  fonts: completeFontsSchema,
  tone: brandToneSchema,
  logoOnDarkMediaId: z.uuid(),
  logoOnLightMediaId: z.uuid(),
});
