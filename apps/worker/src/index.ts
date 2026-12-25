import "varlock/auto-load";
import {
  campaignRun,
  createAgent,
  createBrandKitRun,
  createCutouts,
  createModels,
  createPhotoCheck,
} from "@visora/agent";
import { createDb } from "@visora/db";
import { cutOut } from "@visora/imaging/cutout";
import { startWorker } from "@visora/jobs";
import { createStorage } from "@visora/storage";

import { ENV } from "./env";

// Docker allows 30 seconds (`stop_grace_period`) before it kills the process.
const STOP_TIMEOUT_SECONDS = 20;

const db = createDb(ENV);
const storage = createStorage(ENV);
const models = createModels(ENV);
const agent = createAgent({
  db,
  model: models.agent,
  // A kind that is not listed fails with a clear line in the log.
  definitions: {
    brand_kit: createBrandKitRun({ storage }),
    campaign: campaignRun,
  },
});
const photos = createPhotoCheck({
  db,
  storage,
  findCutout: createCutouts({ db, storage, cutOut }),
  model: models.qc,
});
const worker = await startWorker(ENV, {
  continueRun: agent.continueRun,
  giveUpRun: agent.giveUp,
  checkPhoto: photos.check,
  giveUpPhoto: photos.giveUp,
});

console.info(`[worker] ready, model ${ENV.AGENT_MODEL}, backgrounds from ${ENV.IMAGE_PROVIDER}`);
if (!ENV.ANTHROPIC_API_KEY)
  console.warn(
    "[worker] ANTHROPIC_API_KEY is not set: runs will fail, and photos are hardly checked",
  );
if (
  ENV.IMAGE_PROVIDER === "cloudflare" &&
  !(ENV.CLOUDFLARE_ACCOUNT_ID && ENV.CLOUDFLARE_API_TOKEN)
) {
  console.warn("[worker] CLOUDFLARE_* is not set: no background can be made");
}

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
