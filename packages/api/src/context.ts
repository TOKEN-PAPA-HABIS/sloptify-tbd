import type { Session } from "@visora/auth";
import type { Database } from "@visora/db";
import type { JobQueue } from "@visora/jobs";
import type { Storage } from "@visora/storage";

export type Context = {
  session: Session | null;
  db: Database;
  /** Hands work to the worker. */
  jobs: Pick<JobQueue, "enqueueRun" | "enqueuePhotoCheck">;
  storage: Storage;
  /** The placeholder state a developer chose. The app sets it in local development only. */
  placeholder?: string;
};
