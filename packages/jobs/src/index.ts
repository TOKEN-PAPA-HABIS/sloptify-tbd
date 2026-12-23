import type { Database } from "@visora/db";
import type { DatabaseConfig } from "@visora/db/config";
import { sql } from "drizzle-orm";
import { type ConstructorOptions, PgBoss, fromDrizzle } from "pg-boss";

/** One job runs an **Agent run** from where it is until it ends or waits for something. */
const RUN_QUEUE = "agent-run";
/** pg-boss copies a job here after its last retry. */
const LOST_RUN_QUEUE = "agent-run-lost";

type RunJob = { runId: string };

const runQueueOptions = {
  // A worker that dies stops sending heartbeats, and the job is retried.
  heartbeatSeconds: 30,
  // The longest one job may take, counted from its start or its last Approval.
  expireInSeconds: 30 * 60,
  retryLimit: 4,
  retryDelay: 2,
  retryBackoff: true,
  deadLetter: LOST_RUN_QUEUE,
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
  return boss;
}

export type RunQueue = {
  /**
   * Queues a job that starts or continues an **Agent run**. It is written in the caller's
   * transaction, so the job exists exactly when the change that needs it is committed.
   */
  enqueue(tx: Pick<Database, "execute">, runId: string): Promise<void>;
  stop(): Promise<void>;
};

/** The sending side, for the web app. It connects on first use. */
export function createRunQueue(env: DatabaseConfig): RunQueue {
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

  return {
    async enqueue(tx, runId) {
      const job: RunJob = { runId };
      const id = await (
        await boss()
      ).send(RUN_QUEUE, job, { singletonKey: runId, db: fromDrizzle(tx, sql) });
      if (!id) throw new Error(`The queue refused the job for agent run ${runId}`);
    },
    async stop() {
      await (await started)?.stop();
    },
  };
}

export type RunHandlers = {
  /** Must stop, by throwing, when `signal` aborts: another job may continue the run after that. */
  continueRun(runId: string, signal: AbortSignal): Promise<void>;
  /** Called once a run's job has used up its retries. */
  giveUp(runId: string): Promise<void>;
};

/** The working side, for `apps/worker`. */
export async function startRunWorker(env: DatabaseConfig, handlers: RunHandlers) {
  const boss = await startBoss(env, {
    instanceName: "worker",
    // How soon the job of a dead worker is noticed, on top of heartbeatSeconds.
    superviseIntervalSeconds: 10,
    monitorIntervalSeconds: 10,
  });

  await boss.work<RunJob>(
    RUN_QUEUE,
    { localConcurrency: 4, pollingIntervalSeconds: 1 },
    async (jobs) => {
      for (const job of jobs) await handlers.continueRun(job.data.runId, job.signal);
    },
  );
  await boss.work<RunJob>(LOST_RUN_QUEUE, async (jobs) => {
    for (const job of jobs) await handlers.giveUp(job.data.runId);
  });

  return {
    /** Waits up to `timeoutSeconds` for running jobs, then returns them to the queue. */
    async stop(timeoutSeconds: number) {
      await boss.stop({ timeout: timeoutSeconds * 1000 });
    },
  };
}
