import { approvalDecisionSchema, decidedApprovalSchema } from "../contracts/approval";
import { pickErrors } from "../contracts/errors";
import { protectedProcedure } from "../index";
import * as placeholder from "../placeholder";

/** Placeholder data until #28. */
export const approvalRouter = {
  decide: protectedProcedure
    .errors(pickErrors("APPROVAL_NOT_FOUND", "ALREADY_DECIDED", "BRAND_KIT_INCOMPLETE"))
    .input(approvalDecisionSchema)
    .output(decidedApprovalSchema)
    .handler(async ({ input, context, errors }) => {
      const current = await placeholder.brandKitState(context);
      if (current.state === "approved") throw errors.ALREADY_DECIDED();
      if (current.state !== "review" || current.approvalId !== input.approvalId) {
        throw errors.APPROVAL_NOT_FOUND();
      }
      const { missing } = current.brandKit;
      if (missing.length > 0) throw errors.BRAND_KIT_INCOMPLETE({ data: { missing } });
      return { ...input, decidedAt: new Date() };
    }),
};
