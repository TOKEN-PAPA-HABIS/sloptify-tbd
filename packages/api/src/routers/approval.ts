import { approval } from "@visora/db/schema/agent";
import { brandKit } from "@visora/db/schema/brand";
import { and, eq } from "drizzle-orm";

import { approvalDecisionSchema, decidedApprovalSchema } from "../contracts/approval";
import { missingParts } from "../contracts/brand-kit";
import { pickErrors } from "../contracts/errors";
import { protectedProcedure } from "../index";
import * as placeholder from "../placeholder";
import { continueRun } from "./agent-run";

/** Real, unless a developer chose a placeholder state; that part goes with src/placeholder.ts. */
export const approvalRouter = {
  /** Records the decision, applies it to its subject and lets the waiting **Agent run** continue. */
  decide: protectedProcedure
    .errors(pickErrors("APPROVAL_NOT_FOUND", "ALREADY_DECIDED", "BRAND_KIT_INCOMPLETE"))
    .input(approvalDecisionSchema)
    .output(decidedApprovalSchema)
    .handler(async ({ input, context, errors }) => {
      if (context.placeholder) {
        const current = placeholder.brandKitState(context.placeholder);
        if (current.state === "approved") throw errors.ALREADY_DECIDED();
        if (current.state !== "review" || current.approvalId !== input.approvalId) {
          throw errors.APPROVAL_NOT_FOUND();
        }
        const { missing } = current.brandKit;
        if (missing.length > 0) throw errors.BRAND_KIT_INCOMPLETE({ data: { missing } });
        return { ...input, decidedAt: new Date() };
      }

      const userId = context.session.user.id;
      const decidedAt = new Date();
      // Brand kits only: `plan` and `asset` approvals come with their own features.
      const found = await context.db.query.approval.findFirst({
        where: { id: input.approvalId, brandKit: { brand: { ownerUserId: userId } } },
      });
      if (!found?.brandKitId) throw errors.APPROVAL_NOT_FOUND();
      const { brandKitId, agentRunId } = found;

      await context.db.transaction(async (tx) => {
        const decided = await tx
          .update(approval)
          .set({ decision: input.decision, decidedBy: userId, decidedAt })
          .where(and(eq(approval.id, found.id), eq(approval.decision, "pending")))
          .returning({ id: approval.id });
        if (decided.length === 0) throw errors.ALREADY_DECIDED();

        const [kit] = await tx
          .update(brandKit)
          .set({ status: "approved", approvedAt: decidedAt })
          .where(eq(brandKit.id, brandKitId))
          .returning();
        const missing = missingParts({
          logoOnDark: kit!.logoOnDarkMediaId,
          logoOnLight: kit!.logoOnLightMediaId,
          fonts: kit!.fonts,
        });
        // Throwing undoes both updates.
        if (missing.length > 0) throw errors.BRAND_KIT_INCOMPLETE({ data: { missing } });

        if (agentRunId) await continueRun(context, tx, agentRunId, "waiting_approval");
      });
      return { ...input, decidedAt };
    }),
};
