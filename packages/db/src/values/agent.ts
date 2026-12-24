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
export const agentRunErrors = ["provider_quota", "turn_limit", "unexpected"] as const;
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

/** Every tool an Agent step can record. Campaign tools join this list when they are built. */
export const agentTools = [...brandKitTools] as const;
export const agentToolSchema = z.enum(agentTools);

export const agentStepStatuses = ["running", "ok", "error"] as const;
export const agentStepStatusSchema = z.enum(agentStepStatuses);
