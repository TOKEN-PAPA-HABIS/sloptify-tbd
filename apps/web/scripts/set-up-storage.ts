import "varlock/auto-load";
import { setUpBucket } from "@visora/storage";

import { ENV } from "../src/env";

await setUpBucket(ENV, new URL(ENV.BETTER_AUTH_URL).origin);
console.info(`Bucket "${ENV.S3_BUCKET}" on ${ENV.S3_ENDPOINT} is ready.`);
