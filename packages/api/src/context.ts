import type { Session } from "@visora/auth";
import type { Database } from "@visora/db";

export type Context = {
  session: Session | null;
  db: Database;
};
