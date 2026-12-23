import { createTestDatabase } from "@visora/db/testing";
import { afterAll, afterEach, beforeAll, expect, test } from "bun:test";

import { type RunHandlers, type RunQueue, createRunQueue, startRunWorker } from "../src/index";

let database: Awaited<ReturnType<typeof createTestDatabase>>;
let queue: RunQueue;
const workers: Awaited<ReturnType<typeof startRunWorker>>[] = [];

beforeAll(async () => {
  database = await createTestDatabase();
  queue = createRunQueue({ DATABASE_URL: database.url });
});
afterEach(async () => {
  await Promise.all(workers.splice(0).map((worker) => worker.stop(1)));
});
afterAll(async () => {
  await queue.stop();
  await database.drop();
});

async function work(continueRun: RunHandlers["continueRun"]) {
  const worker = await startRunWorker(
    { DATABASE_URL: database.url },
    { continueRun, giveUp: async () => {} },
  );
  workers.push(worker);
  return worker;
}
const enqueue = (runId: string) => database.db.transaction((tx) => queue.enqueue(tx, runId));

test("a job reaches the worker only when its transaction commits", async () => {
  const undone = database.db.transaction(async (tx) => {
    await queue.enqueue(tx, "undone");
    throw new Error("rolled back");
  });
  await expect(undone).rejects.toThrow("rolled back");
  await enqueue("kept");

  const received = Promise.withResolvers<string>();
  await work(async (runId) => received.resolve(runId));
  expect(await received.promise).toBe("kept");
});

test("jobs of one run wait for each other, other runs do not", async () => {
  const log: string[] = [];
  const firstMayEnd = Promise.withResolvers<void>();
  const otherRan = Promise.withResolvers<void>();
  const secondRan = Promise.withResolvers<void>();
  await enqueue("a");
  await work(async (runId) => {
    const nth = log.filter((line) => line.startsWith(`${runId} start`)).length + 1;
    log.push(`${runId} start ${nth}`);
    if (runId === "b") otherRan.resolve();
    else if (nth === 1) {
      // Like an Approval decided before the first job is completely done.
      await enqueue("a");
      await enqueue("b");
      await firstMayEnd.promise;
    }
    log.push(`${runId} end ${nth}`);
    if (runId === "a" && nth === 2) secondRan.resolve();
  });

  await otherRan.promise;
  await Bun.sleep(1500);
  expect(log).not.toContain("a start 2");
  firstMayEnd.resolve();
  await secondRan.promise;
  expect(log.indexOf("a start 2")).toBeGreaterThan(log.indexOf("a end 1"));
}, 15_000);

test("a job still running when the worker stops goes to the next worker", async () => {
  await enqueue("interrupted");
  const started = Promise.withResolvers<void>();
  const aborted = Promise.withResolvers<void>();
  const first = await work((_, signal) => {
    started.resolve();
    return new Promise((_, reject) => {
      signal.addEventListener("abort", () => {
        aborted.resolve();
        reject(new Error("stopped"));
      });
    });
  });
  await started.promise;
  await first.stop(1);
  await aborted.promise;

  const received = Promise.withResolvers<string>();
  await work(async (runId) => received.resolve(runId));
  expect(await received.promise).toBe("interrupted");
}, 20_000);
