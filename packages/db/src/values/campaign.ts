import { type FormatKey, formats } from "@visora/design-doc/formats";
import { z } from "zod";

// Shapes of the values stored by schema/campaign.ts; the rules in values/brand.ts apply here too.

export { type AssetCopy, assetCopySchema } from "@visora/design-doc/schema";

export const contentLanguages = ["id", "en"] as const;
export const contentLanguageSchema = z.enum(contentLanguages);

/** The preset **Formats**, the only ones the agent plans with. */
export const formatKeySchema = z.enum(Object.keys(formats) as [FormatKey, ...FormatKey[]]);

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
