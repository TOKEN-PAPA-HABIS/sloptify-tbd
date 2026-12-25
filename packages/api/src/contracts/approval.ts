import { z } from "zod";

const approvalId = z.uuid();

/** What the agent should change. */
export const changeNoteSchema = z.string().trim().min(3).max(500);

/**
 * Only a **Plan** can be rejected here, and the note tells the agent what to change. A user rejects a
 * **Brand kit** with `brandKit.reread`. **Asset** approvals come with their own feature.
 */
export const approvalDecisionSchema = z.discriminatedUnion("decision", [
  z.object({ approvalId, decision: z.literal("approved") }),
  z.object({
    approvalId,
    decision: z.literal("rejected"),
    note: changeNoteSchema,
  }),
]);

export const decidedApprovalSchema = z.object({
  approvalId,
  decision: z.enum(["approved", "rejected"]),
  decidedAt: z.date(),
});
