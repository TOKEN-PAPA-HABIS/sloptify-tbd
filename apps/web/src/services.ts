import { createAuth } from "@visora/auth";
import { createDb } from "@visora/db";
import { createRunQueue } from "@visora/jobs";

import { ENV } from "./env.server";

export const db = createDb(ENV);
export const auth = createAuth(ENV, db);
export const runs = createRunQueue(ENV);
