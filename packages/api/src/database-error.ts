import { DrizzleQueryError } from "drizzle-orm";

export const FOREIGN_KEY_VIOLATION = "23503";
export const UNIQUE_VIOLATION = "23505";

/** Whether Postgres refused a query for this reason. */
export function hasDatabaseCode(error: unknown, code: string) {
  return (
    error instanceof DrizzleQueryError &&
    error.cause !== undefined &&
    "code" in error.cause &&
    error.cause.code === code
  );
}
