import { createAuth } from "@sloptify-tbd/auth";
import { createDb } from "@sloptify-tbd/db";

import { ENV } from "./env.server";

export const db = createDb(ENV);
export const auth = createAuth(ENV, db);
