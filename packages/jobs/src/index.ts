import type { Database } from "@visora/db";
import type { DatabaseConfig } from "@visora/db/config";
import { sql } from "drizzle-orm";
import {
  type ConstructorOptions,
  PgBoss,
  type SendOptions,
  type WorkOptions,
  fromDrizzle,
} from "pg-boss";

/** One job runs an **Agent run** from where it is until it ends or waits for something. */
const RUN_QUEUE = "agent-run";
/** pg-boss copies a job here after its last retry. */
const LOST_RUN_QUEUE = "agent-run-lost";
/** One job checks one product photo. */
const PHOTO_QUEUE = "photo-check";
const LOST_PHOTO_QUEUE = "photo-check-lost";

type RunJob = { runId: string };
type PhotoJob = { mediaId: string };

const sharedOptions = {
  // A worker that dies stops sending heartbeats, and the job is retried.
  heartbeatSeconds: 30,
  retryDelay: 2,
  retryBackoff: true,
};
const runQueueOptions = {
  ...sharedOptions,
  // The longest one job may take, counted from its start or its last Approval.
  expireInSeconds: 30 * 60,
  retryLimit: 4,
  deadLetter: LOST_RUN_QUEUE,
};
const photoQueueOptions = {
  ...sharedOptions,
  // Photos are cut out one by one, so a job also waits for the photos before it.
  expireInSeconds: 10 * 60,
  retryLimit: 3,
  deadLetter: LOST_PHOTO_QUEUE,
};

async function startBoss(env: DatabaseConfig, options: ConstructorOptions) {
  const boss = new PgBoss({ connectionString: env.DATABASE_URL, schedule: false, ...options });
  // Without a listener, a lost database connection would end the process.
  boss.on("error", (error) => console.error("[jobs]", error));
  await boss.start();
  await boss.createQueue(LOST_RUN_QUEUE);
  // "singleton" with the run's id as key: jobs of the same run never overlap.
  await boss.createQueue(RUN_QUEUE, { ...runQueueOptions, policy: "singleton" });
  // createQueue leaves an existing queue as it is.
  await boss.updateQueue(RUN_QUEUE, runQueueOptions);
  await boss.createQueue(LOST_PHOTO_QUEUE);
  await boss.createQueue(PHOTO_QUEUE, photoQueueOptions);
  await boss.updateQueue(PHOTO_QUEUE, photoQueueOptions);
  return boss;
}

type Transaction = Pick<Database, "execute">;

/**
 * Every job is written in the caller's transaction, so it exists exactly when the change that needs
 * it is committed.
 */
export type JobQueue = {
  /** Queues a job that starts or continues an **Agent run**. */
  enqueueRun(tx: Transaction, runId: string): Promise<void>;
  /** Queues the **Photo check** of a product photo. */
  enqueuePhotoCheck(tx: Transaction, mediaId: string): Promise<void>;
  stop(): Promise<void>;
};

/** The sending side, for the web app. It connects on first use. */
export function createJobQueue(env: DatabaseConfig): JobQueue {
  let started: Promise<PgBoss> | undefined;
  const boss = () => {
    started ??= startBoss(env, { supervise: false, max: 2, instanceName: "web" }).catch(
      (error: unknown) => {
        started = undefined;
        throw error;
      },
    );
    return started;
  };
  async function send(tx: Transaction, queue: string, job: object, options?: SendOptions) {
    const id = await (await boss()).send(queue, job, { ...options, db: fromDrizzle(tx, sql) });
    if (!id) throw new Error(`The queue "${queue}" refused the job ${JSON.stringify(job)}`);
  }

  return {
    enqueueRun: (tx, runId) =>
      send(tx, RUN_QUEUE, { runId } satisfies RunJob, { singletonKey: runId }),
    enqueuePhotoCheck: (tx, mediaId) => send(tx, PHOTO_QUEUE, { mediaId } satisfies PhotoJob),
    async stop() {
      await (await started)?.stop();
    },
  };
}

export type JobHandlers = {
  /** Must stop, by throwing, when `signal` aborts: another job may continue the run after that. */
  continueRun(runId: string, signal: AbortSignal): Promise<void>;
  /** Called once a run's job has used up its retries. */
  giveUpRun(runId: string): Promise<void>;
  checkPhoto(mediaId: string, signal: AbortSignal): Promise<void>;
  /** Called once a photo's job has used up its retries. */
  giveUpPhoto(mediaId: string): Promise<void>;
};

/** The working side, for `apps/worker`. */
export async function startWorker(env: DatabaseConfig, handlers: JobHandlers) {
  const boss = await startBoss(env, {
    instanceName: "worker",
    // How soon the job of a dead worker is noticed, on top of heartbeatSeconds.
    superviseIntervalSeconds: 10,
    monitorIntervalSeconds: 10,
  });
  const work = <Job extends object>(
    queue: string,
    handle: (job: Job, signal: AbortSignal) => Promise<void>,
    options: WorkOptions = {},
  ) =>
    boss.work<Job>(queue, options, async (jobs) => {
      for (const job of jobs) await handle(job.data, job.signal);
    });

  await work<RunJob>(RUN_QUEUE, ({ runId }, signal) => handlers.continueRun(runId, signal), {
    localConcurrency: 4,
    pollingIntervalSeconds: 1,
  });
  await work<RunJob>(LOST_RUN_QUEUE, ({ runId }) => handlers.giveUpRun(runId));
  await work<PhotoJob>(
    PHOTO_QUEUE,
    ({ mediaId }, signal) => handlers.checkPhoto(mediaId, signal),
    // One photo is cut out while the model looks at another.
    { localConcurrency: 2, pollingIntervalSeconds: 1 },
  );
  await work<PhotoJob>(LOST_PHOTO_QUEUE, ({ mediaId }) => handlers.giveUpPhoto(mediaId));

  return {
    /** Waits up to `timeoutSeconds` for running jobs, then returns them to the queue. */
    async stop(timeoutSeconds: number) {
      await boss.stop({ timeout: timeoutSeconds * 1000 });
    },
  };
}
