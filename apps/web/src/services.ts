import { createAuth } from "@visora/auth";
import { createDb } from "@visora/db";
import { createJobQueue } from "@visora/jobs";
import { createStorage } from "@visora/storage";

import { ENV } from "./env.server";

export const db = createDb(ENV);
export const auth = createAuth(ENV, db);
export const jobs = createJobQueue(ENV);
export const storage = createStorage(ENV);
