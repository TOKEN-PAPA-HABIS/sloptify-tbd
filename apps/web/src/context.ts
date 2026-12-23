import type { Context as ApiContext } from "@visora/api/context";
import type { NextRequest } from "next/server";

import { ENV } from "./env.server";
import { auth, db, runs, storage } from "./services";

/** Holds the name of a placeholder state; see docs/api.md, "Placeholder data". */
const PLACEHOLDER_COOKIE = "visora-placeholder";

export async function createContext(req: NextRequest): Promise<ApiContext> {
  const session = await auth.api.getSession({
    headers: req.headers,
  });
  return {
    db,
    runs,
    session,
    storage,
    placeholder:
      ENV.NODE_ENV === "development" ? req.cookies.get(PLACEHOLDER_COOKIE)?.value : undefined,
  };
}

export type Context = Awaited<ReturnType<typeof createContext>>;
