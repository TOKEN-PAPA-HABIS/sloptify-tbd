import type { Session } from "@visora/auth";
import type { Database } from "@visora/db";

export type Context = {
  session: Session | null;
  db: Database;
  /** The placeholder state a developer chose. The app sets it in local development only. */
  placeholder?: string;
};
