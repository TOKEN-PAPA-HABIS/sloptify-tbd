import type { Session } from "@visora/auth";
import type { Database } from "@visora/db";
import type { RunQueue } from "@visora/jobs";

export type Context = {
  session: Session | null;
  db: Database;
  /** Hands **Agent runs** to the worker. */
  runs: Pick<RunQueue, "enqueue">;
  /** The placeholder state a developer chose. The app sets it in local development only. */
  placeholder?: string;
};
