import {
  assetCopySchema,
  contentLanguageSchema,
  formatKeySchema,
  planSummarySchema,
} from "@visora/db/values/campaign";
import { z } from "zod";

import { agentRunProgressSchema } from "./agent-run";

export * from "@visora/db/values/campaign";

export const MAX_CAMPAIGNS_PER_MONTH = 5;
export const MAX_PLAN_ITEMS = 6;
/** How often a user can send a **Plan** back with a note. */
export const MAX_PLAN_CHANGES = 2;

export const goalSchema = z.string().trim().min(3).max(500);

export const startCampaignSchema = z.object({
  goal: goalSchema,
  /** The language of the texts and captions; the user's own setting when left out. */
  contentLanguage: contentLanguageSchema.optional(),
});

export const planItemInputSchema = z.object({
  title: z.string().trim().min(1).max(80),
  format: formatKeySchema,
  /** The text inside the image. */
  copy: assetCopySchema,
  /** The text posted beside the image. */
  caption: z.string().trim().max(2200).nullable(),
  /** Null for an item that is not tied to a moment. It then has no place in the calendar. */
  publishAt: z.date().nullable(),
  productId: z.uuid().nullable(),
});
export type PlanItemInput = z.infer<typeof planItemInputSchema>;

export const planItemSchema = planItemInputSchema.omit({ productId: true }).extend({
  id: z.uuid(),
  product: z
    .object({
      id: z.uuid(),
      name: z.string(),
      priceIdr: z.int().nonnegative().nullable(),
      /** Short-lived, like every file link. */
      photoUrl: z.string(),
    })
    .nullable(),
});
export type PlanItem = z.infer<typeof planItemSchema>;

export const planSchema = z.object({
  name: z.string(),
  /** Null when the **Goal** gives no dates. Both days are included. */
  period: z.object({ start: z.iso.date(), end: z.iso.date() }).nullable(),
  summary: planSummarySchema,
  items: z.array(planItemSchema),
});
export type Plan = z.infer<typeof planSchema>;

const base = z.object({
  id: z.uuid(),
  goal: goalSchema,
  contentLanguage: contentLanguageSchema,
  createdAt: z.date(),
  /** The notes the user sent the **Plan** back with, oldest first. */
  changeRequests: z.array(z.object({ note: z.string(), createdAt: z.date() })),
  /** The newest **Agent run**. */
  run: agentRunProgressSchema,
  /** Null until the agent has made one. It stays visible while the agent makes the next one. */
  plan: planSchema.nullable(),
});

/** The server derives `state` from what exists, so the page keeps no progress of its own. */
export const campaignSchema = z.discriminatedUnion("state", [
  /** The agent makes a plan, or a new one after a note. Poll while in this state. */
  base.extend({ state: z.literal("planning") }),
  /** Continue with `agentRun.resume`. */
  base.extend({ state: z.literal("paused") }),
  /**
   * Continue with `campaign.retry`. When `run.error` is `goal_declined`, ask for another goal and
   * send it along.
   */
  base.extend({ state: z.literal("failed") }),
  /** The plan waits for its **Approval**, and its items can be changed. */
  base.extend({
    state: z.literal("plan_review"),
    plan: planSchema,
    approvalId: z.uuid(),
    changesLeft: z.int().min(0).max(MAX_PLAN_CHANGES),
  }),
  base.extend({ state: z.literal("plan_approved"), plan: planSchema }),
]);
export type Campaign = z.infer<typeof campaignSchema>;

export const campaignListSchema = z.object({
  /** The last changed first. */
  campaigns: z.array(
    z.object({
      id: z.uuid(),
      goal: goalSchema,
      /** Null until there is a plan. */
      name: z.string().nullable(),
      state: z.enum(campaignSchema.options.map((option) => option.shape.state.value)),
      itemCount: z.int().nonnegative(),
      period: planSchema.shape.period,
      updatedAt: z.date(),
    }),
  ),
  quota: z.object({ used: z.int().nonnegative(), limit: z.int().positive() }),
});
