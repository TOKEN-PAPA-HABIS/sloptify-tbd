import { type FormatKey, formats } from "@visora/design-doc/formats";
import { assetCopySchema } from "@visora/design-doc/schema";
import { z } from "zod";

// Shapes of the values stored by schema/campaign.ts; the rules in values/brand.ts apply here too.

export { type AssetCopy, assetCopySchema } from "@visora/design-doc/schema";

export const contentLanguages = ["id", "en"] as const;
export const contentLanguageSchema = z.enum(contentLanguages);

/** The preset **Formats**, the only ones the agent plans with. */
export const formatKeySchema = z.enum(Object.keys(formats) as [FormatKey, ...FormatKey[]]);

export const MAX_PLAN_ITEMS = 6;

/** What a **Plan item** says and in which **Format**. */
export const planItemContentSchema = z.object({
  title: z.string().trim().min(1).max(80),
  format: formatKeySchema,
  /** The text inside the image. */
  copy: assetCopySchema,
  /** The text posted beside the image. */
  caption: z.string().trim().max(2200).nullable(),
});

/** The part of a **Plan** that is about the whole **Campaign**. */
export const planSummarySchema = z.object({
  audience: z.string().trim().min(1).max(200),
  keyMessage: z.string().trim().min(1).max(300),
  cta: z.string().trim().min(1).max(100),
  tone: z.string().trim().min(1).max(200),
  /** The discount the **Goal** names, or null. */
  discountPercent: z.int().min(1).max(100).nullable(),
  /** What the **Goal** left open and the agent filled in, for the user to correct. */
  assumptions: z.array(z.string().trim().min(1).max(300)).max(6),
});
export type PlanSummary = z.infer<typeof planSummarySchema>;
