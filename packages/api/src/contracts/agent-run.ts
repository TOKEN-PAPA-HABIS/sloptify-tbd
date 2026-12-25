import {
  agentRunErrorSchema,
  agentRunKindSchema,
  agentRunStatusSchema,
  agentStepStatusSchema,
  agentToolSchema,
} from "@visora/db/values/agent";
import { z } from "zod";

export * from "@visora/db/values/agent";

export const agentStepSchema = z.object({
  seq: z.int().positive(),
  tool: agentToolSchema,
  status: agentStepStatusSchema,
  durationMs: z.int().nonnegative().nullable(),
  createdAt: z.date(),
});

export const agentRunProgressSchema = z.object({
  id: z.uuid(),
  kind: agentRunKindSchema,
  status: agentRunStatusSchema,
  /** Set while the run is paused or failed. */
  error: agentRunErrorSchema.nullable(),
  steps: z.array(agentStepSchema),
  createdAt: z.date(),
});
export type AgentRunProgress = z.infer<typeof agentRunProgressSchema>;

/** What a finished planning step found or made. */
export const planStepResultSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("brand_kit"), version: z.int().positive() }),
  z.object({ type: z.literal("products"), count: z.int().nonnegative() }),
  z.object({
    type: z.literal("plan"),
    itemCount: z.int().positive(),
    /** After a change request: one sentence from the agent about what it changed. */
    reply: z.string().nullable(),
  }),
]);
export type PlanStepResult = z.infer<typeof planStepResultSchema>;

export const campaignRunProgressSchema = agentRunProgressSchema.extend({
  steps: z.array(
    agentStepSchema.extend({
      /** Null while the step runs, when it failed, and for a tool that has nothing to show. */
      result: planStepResultSchema.nullable(),
    }),
  ),
});
export type CampaignRunProgress = z.infer<typeof campaignRunProgressSchema>;
