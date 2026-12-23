import { z } from "zod";

/**
 * A **Brand kit** can only be approved here; `brandKit.reread` is how a user rejects one. The
 * **Plan** and **Asset** approvals add "rejected" with a note.
 */
export const approvalDecisionSchema = z.object({
  approvalId: z.uuid(),
  decision: z.literal("approved"),
});

export const decidedApprovalSchema = approvalDecisionSchema.extend({ decidedAt: z.date() });
