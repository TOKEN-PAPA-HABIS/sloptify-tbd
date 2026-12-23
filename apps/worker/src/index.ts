import "varlock/auto-load";
import { createAgent, createAgentModel } from "@visora/agent";
import { createDb } from "@visora/db";
import { startRunWorker } from "@visora/jobs";

import { ENV } from "./env";

// Docker allows 30 seconds (`stop_grace_period`) before it kills the process.
const STOP_TIMEOUT_SECONDS = 20;

const db = createDb(ENV);
const agent = createAgent({
  db,
  model: createAgentModel(ENV),
  // #28 adds `brand_kit`. Until then every run fails with a clear line in the log.
  definitions: {},
});
const worker = await startRunWorker(ENV, agent);

console.info(`[worker] ready, model ${ENV.AGENT_MODEL}`);
if (!ENV.ANTHROPIC_API_KEY) console.warn("[worker] ANTHROPIC_API_KEY is not set: runs will fail");

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  console.info("[worker] stopping");
  await worker.stop(STOP_TIMEOUT_SECONDS);
  await db.$client.end();
  process.exit(0);
}
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
