import type { Database } from "@visora/db";
import { agentRun } from "@visora/db/schema/agent";
import { and, eq } from "drizzle-orm";

import type { AgentToolName } from "./definition";

export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

/** The latest successful call of one of these tools in this run. */
export const findStep = (db: Database, runId: string, ...tools: AgentToolName[]) =>
  db.query.agentStep.findFirst({
    where: { runId, tool: { in: tools }, status: "ok" },
    orderBy: { seq: "desc" },
  });

/** Call it before a tool saves its result, so a run that was ended in the meantime changes nothing. */
export async function assertRunning(tx: Transaction, runId: string) {
  const [active] = await tx
    .select({ id: agentRun.id })
    .from(agentRun)
    .where(and(eq(agentRun.id, runId), eq(agentRun.status, "running")));
  if (!active) throw new Error("This run has ended");
}
