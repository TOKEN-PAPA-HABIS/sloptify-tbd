import { createRouterClient } from "@orpc/server";
import { createAuth } from "@visora/auth";
import type { Database } from "@visora/db";
import { createMemoryStorage } from "@visora/storage/memory";

import type { Context } from "../src/context";
import { appRouter } from "../src/routers/index";

const BETTER_AUTH_URL = "http://localhost:3001";

/** For tests that queue nothing. */
export const noQueue: Context["jobs"] = {
  enqueueRun: () => Promise.reject(new Error("This test has no queue; pass `jobs`")),
  enqueuePhotoCheck: () => Promise.reject(new Error("This test has no queue; pass `jobs`")),
};

/** Signs up a new user and returns a client that calls the procedures as that user. */
export async function signedInClient(
  db: Database,
  context: Partial<Pick<Context, "placeholder" | "jobs" | "storage">> = {},
) {
  const auth = createAuth(
    { BETTER_AUTH_URL, BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret" },
    db,
  );
  const response = await auth.api.signUpEmail({
    body: {
      name: "Test User",
      email: `${crypto.randomUUID()}@example.com`,
      password: crypto.randomUUID(),
    },
    asResponse: true,
  });
  const cookie = response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");
  const session = await auth.api.getSession({ headers: new Headers({ cookie }) });
  if (!session) throw new Error("The test user has no session");

  return createRouterClient(appRouter, {
    context: { db, session, jobs: noQueue, storage: createMemoryStorage(), ...context },
  });
}

export function signedOutClient(db: Database) {
  return createRouterClient(appRouter, {
    context: { db, session: null, jobs: noQueue, storage: createMemoryStorage() },
  });
}
