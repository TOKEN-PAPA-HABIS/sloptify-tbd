import type { Session } from "@sloptify-tbd/auth";
import type { Database } from "@sloptify-tbd/db";

export type Context = {
  session: Session | null;
  db: Database;
};
