import { ORPCError } from "@orpc/server";
import type { Database } from "@visora/db";
import { approval } from "@visora/db/schema/agent";
import { brandKit } from "@visora/db/schema/brand";
import { asset, campaign } from "@visora/db/schema/campaign";
import { and, eq, sql } from "drizzle-orm";
import type { z } from "zod";

import { approvalDecisionSchema, decidedApprovalSchema } from "../contracts/approval";
import { missingParts } from "../contracts/brand-kit";
import { MAX_PLAN_CHANGES } from "../contracts/campaign";
import { pickErrors } from "../contracts/errors";
import { protectedProcedure } from "../index";
import * as placeholder from "../placeholder";
import * as campaignPlaceholder from "../placeholder-campaign";
import { continueRun } from "./agent-run";
import { lockCampaign } from "./campaign";

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

const deciding = protectedProcedure.errors(
  pickErrors(
    "APPROVAL_NOT_FOUND",
    "ALREADY_DECIDED",
    "BRAND_KIT_INCOMPLETE",
    "PLAN_EMPTY",
    "PLAN_CHANGE_LIMIT",
  ),
);
type Errors = Parameters<Parameters<typeof deciding.handler>[0]>[0]["errors"];
type Decision = z.infer<typeof approvalDecisionSchema>;

/** Real, unless a developer chose a placeholder state; that part goes with src/placeholder*.ts. */
export const approvalRouter = {
  /** Records the decision, applies it to its subject and lets the waiting **Agent run** continue. */
  decide: deciding
    .input(approvalDecisionSchema)
    .output(decidedApprovalSchema)
    .handler(async ({ input, context, errors }) => {
      const { approvalId, decision } = input;
      const decidedAt = new Date();
      if (context.placeholder) {
        decidePlaceholder(context.placeholder, input, errors);
        return { approvalId, decision, decidedAt };
      }

      const { session } = context;
      const brand = { ownerUserId: session.user.id };
      // `asset` approvals come with their own feature.
      const found = await context.db.query.approval.findFirst({
        where: { id: approvalId, OR: [{ brandKit: { brand } }, { campaign: { brand } }] },
      });
      if (!found) throw errors.APPROVAL_NOT_FOUND();

      await context.db.transaction(async (tx) => {
        // Before the update below, in the same order as a change to an item: no deadlock.
        if (found.campaignId) await lockCampaign(tx, session, found.campaignId);
        const decided = await tx
          .update(approval)
          .set({
            decision,
            decidedBy: session.user.id,
            decidedAt,
            note: input.decision === "rejected" ? input.note : null,
          })
          .where(and(eq(approval.id, found.id), eq(approval.decision, "pending")))
          .returning({ id: approval.id });
        if (decided.length === 0) throw errors.ALREADY_DECIDED();

        // Throwing in here undoes everything above.
        if (found.brandKitId) {
          if (decision === "rejected") {
            throw new ORPCError("BAD_REQUEST", {
              message: "Reject a brand kit with brandKit.reread",
            });
          }
          await approveBrandKit(tx, found.brandKitId, decidedAt, errors);
        }
        if (found.campaignId) await decidePlan(tx, found.campaignId, input, errors);
        if (found.agentRunId) await continueRun(context, tx, found.agentRunId, "waiting_approval");
      });
      return { approvalId, decision, decidedAt };
    }),
};

async function approveBrandKit(tx: Transaction, id: string, approvedAt: Date, errors: Errors) {
  const [kit] = await tx
    .update(brandKit)
    .set({ status: "approved", approvedAt })
    .where(eq(brandKit.id, id))
    .returning();
  const missing = missingParts({
    logoOnDark: kit!.logoOnDarkMediaId,
    logoOnLight: kit!.logoOnLightMediaId,
    fonts: kit!.fonts,
  });
  if (missing.length > 0) throw errors.BRAND_KIT_INCOMPLETE({ data: { missing } });
}

async function decidePlan(tx: Transaction, id: string, input: Decision, errors: Errors) {
  if (input.decision === "approved") {
    const items = await tx.$count(asset, eq(asset.campaignId, id));
    if (items === 0) throw errors.PLAN_EMPTY();
    return;
  }
  const [changed] = await tx
    .update(campaign)
    .set({ replanCount: sql`${campaign.replanCount} + 1` })
    .where(eq(campaign.id, id))
    .returning({ replanCount: campaign.replanCount });
  if (changed!.replanCount > MAX_PLAN_CHANGES) throw errors.PLAN_CHANGE_LIMIT();
}

function decidePlaceholder(name: string, input: Decision, errors: Errors) {
  if (campaignPlaceholder.isCampaignState(name)) {
    const current = campaignPlaceholder.campaign(name);
    if (current.state === "plan_approved") throw errors.ALREADY_DECIDED();
    if (current.state !== "plan_review" || current.approvalId !== input.approvalId) {
      throw errors.APPROVAL_NOT_FOUND();
    }
    if (input.decision === "approved" && current.plan.items.length === 0) throw errors.PLAN_EMPTY();
    if (input.decision === "rejected" && current.changesLeft === 0) {
      throw errors.PLAN_CHANGE_LIMIT();
    }
    return;
  }
  const current = placeholder.brandKitState(name);
  if (current.state === "approved") throw errors.ALREADY_DECIDED();
  if (current.state !== "review" || current.approvalId !== input.approvalId) {
    throw errors.APPROVAL_NOT_FOUND();
  }
  const { missing } = current.brandKit;
  if (missing.length > 0) throw errors.BRAND_KIT_INCOMPLETE({ data: { missing } });
}
