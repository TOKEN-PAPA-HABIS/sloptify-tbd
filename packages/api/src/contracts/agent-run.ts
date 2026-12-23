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
