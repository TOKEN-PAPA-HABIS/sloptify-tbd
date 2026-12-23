import type { Session } from "@visora/auth";
import type { Database } from "@visora/db";
import { agentRun } from "@visora/db/schema/agent";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import type { Context } from "../context";
import { type AgentRunProgress, agentRunProgressSchema } from "../contracts/agent-run";
import { pickErrors } from "../contracts/errors";
import { protectedProcedure } from "../index";
import * as placeholder from "../placeholder";

const runInputSchema = z.object({ runId: z.uuid() });

function findRun({ db, session }: { db: Database; session: Session }, runId: string) {
  return db.query.agentRun.findFirst({
    where: { id: runId, brand: { ownerUserId: session.user.id } },
    columns: { messages: false },
    with: { steps: { orderBy: { seq: "asc" } } },
  });
}

/**
 * Queues a run that stopped at `from`, in the caller's transaction. False when the run is no longer
 * there, e.g. because a second click already continued it.
 */
export async function continueRun(
  { runs }: Pick<Context, "runs">,
  tx: Parameters<Parameters<Database["transaction"]>[0]>[0],
  runId: string,
  from: "paused" | "waiting_approval",
) {
  const queued = await tx
    .update(agentRun)
    .set({ status: "queued", error: null })
    .where(and(eq(agentRun.id, runId), eq(agentRun.status, from)))
    .returning({ id: agentRun.id });
  if (queued.length === 0) return false;
  await runs.enqueue(tx, runId);
  return true;
}

/** Real, unless a developer chose a placeholder state; that part goes with src/placeholder.ts. */
export const agentRunRouter = {
  /** One run's status and steps. The brand kit page reads them from `brandKit.current` instead. */
  get: protectedProcedure
    .errors(pickErrors("RUN_NOT_FOUND"))
    .input(runInputSchema)
    .output(agentRunProgressSchema)
    .handler(async ({ input, context, errors }) => {
      const run = context.placeholder
        ? await placeholderRun(context)
        : await findRun(context, input.runId);
      if (run?.id !== input.runId) throw errors.RUN_NOT_FOUND();
      return run;
    }),

  /** Continues a **Paused run** where it stopped. */
  resume: protectedProcedure
    .errors(pickErrors("RUN_NOT_FOUND", "RUN_NOT_PAUSED"))
    .input(runInputSchema)
    .output(agentRunProgressSchema)
    .handler(async ({ input, context, errors }) => {
      if (context.placeholder) {
        const { state } = await placeholder.brandKitState(context);
        if (state !== "paused") throw errors.RUN_NOT_PAUSED();
        return placeholder.run("queued");
      }
      const run = await findRun(context, input.runId);
      if (!run) throw errors.RUN_NOT_FOUND();
      const resumed = await context.db.transaction((tx) =>
        continueRun(context, tx, run.id, "paused"),
      );
      if (!resumed) throw errors.RUN_NOT_PAUSED();
      return { ...run, status: "queued", error: null };
    }),
};

async function placeholderRun(
  context: Parameters<typeof placeholder.brandKitState>[0],
): Promise<AgentRunProgress> {
  const current = await placeholder.brandKitState(context);
  if ("run" in current) return current.run;
  return placeholder.run(current.state === "review" ? "waiting_approval" : "done");
}
