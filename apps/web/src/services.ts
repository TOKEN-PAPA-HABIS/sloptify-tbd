import { createAuth } from "@visora/auth";
import { createDb } from "@visora/db";
import { createRunQueue } from "@visora/jobs";
import { createStorage } from "@visora/storage";

import { ENV } from "./env.server";

export const db = createDb(ENV);
export const auth = createAuth(ENV, db);
export const runs = createRunQueue(ENV);
export const storage = createStorage(ENV);
