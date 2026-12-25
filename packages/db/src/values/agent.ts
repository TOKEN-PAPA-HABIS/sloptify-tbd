import { z } from "zod";

import { measuredColorSchema } from "./brand";

// Shapes of the values stored by schema/agent.ts; the rules in values/brand.ts apply here too.

export const agentRunKinds = ["brand_kit", "campaign", "revision"] as const;
export const agentRunKindSchema = z.enum(agentRunKinds);

export const agentRunStatuses = [
  "queued",
  "running",
  "waiting_approval",
  "paused",
  "done",
  "failed",
] as const;
export const agentRunStatusSchema = z.enum(agentRunStatuses);

/** Why a run is paused or failed. The UI translates the code; details belong in the logs. */
export const agentRunErrors = [
  "provider_quota",
  "turn_limit",
  /** The **Goal** has nothing to do with promotional content. */
  "goal_declined",
  "unexpected",
] as const;
export const agentRunErrorSchema = z.enum(agentRunErrors);

/** The tools of a `brand_kit` run, in order. The UI shows them as its four stages. */
export const brandKitTools = [
  "prepare_logo",
  "extract_palette",
  "propose_brand_kit",
  "request_approval",
] as const;
export const brandKitToolSchema = z.enum(brandKitTools);

/**
 * What `prepare_logo` and `extract_palette` leave on their **Agent step**. The page shows it while
 * the agent still reads, and `propose_brand_kit` uses it.
 */
export const preparedLogoSchema = z.object({
  /** Null when the seller has to upload this one. */
  logoOnDarkMediaId: z.uuid().nullable(),
  logoOnLightMediaId: z.uuid().nullable(),
});
export const measuredPaletteSchema = z.object({ colors: z.array(measuredColorSchema) });

/** The tools of a `campaign` run up to the approved **Plan**, in order. */
export const planTools = [
  "get_brand_kit",
  "get_products",
  "plan_campaign",
  "request_approval",
] as const;

/** What the planning tools leave on their **Agent step**. The agent panel shows a part of it. */
export const brandKitReadSchema = z.object({ version: z.int().positive() });
export const productsReadSchema = z.object({ products: z.array(z.unknown()) });
export const planSavedSchema = z.object({
  itemCount: z.int().positive(),
  /** What the agent changed after a note, in its own words. */
  reply: z.string().nullable(),
});

/** Every tool an Agent step can record. The tools that make the designs join when they are built. */
export const agentTools = [
  ...brandKitTools,
  "get_brand_kit",
  "get_products",
  "plan_campaign",
  /** Ends the run when the **Goal** does not fit. */
  "decline_goal",
] as const;
export const agentToolSchema = z.enum(agentTools);

export const agentStepStatuses = ["running", "ok", "error"] as const;
export const agentStepStatusSchema = z.enum(agentStepStatuses);
