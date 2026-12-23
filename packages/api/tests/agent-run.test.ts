import type { Database } from "@visora/db";
import { agentRun, agentStep, approval } from "@visora/db/schema/agent";
import { brandKit, media } from "@visora/db/schema/brand";
import { createTestDatabase } from "@visora/db/testing";
import { type RunQueue, createRunQueue } from "@visora/jobs";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql } from "drizzle-orm";

import { signedInClient } from "./client";

let database: Awaited<ReturnType<typeof createTestDatabase>>;
let db: Database;
let runs: RunQueue;
beforeAll(async () => {
  database = await createTestDatabase();
  db = database.db;
  runs = createRunQueue({ DATABASE_URL: database.url });
});
afterAll(async () => {
  await runs.stop();
  await database.drop();
});

async function seller() {
  const client = await signedInClient(db, { runs });
  const brand = await client.brand.save({
    name: "Kopi Senja",
    category: "food_drink",
    city: "Bogor",
    mainCustomer: "Mahasiswa",
  });
  return { client, brandId: brand.id };
}

async function addRun(brandId: string, values: Partial<typeof agentRun.$inferInsert> = {}) {
  const [run] = await db
    .insert(agentRun)
    .values({ brandId, kind: "brand_kit", ...values })
    .returning();
  return run!.id;
}

/** A proposed kit whose **Approval** a run is waiting for. */
async function addProposal(brandId: string, heading: "fraunces" | null = "fraunces") {
  const runId = await addRun(brandId, { status: "waiting_approval" });
  const [logo] = await db
    .insert(media)
    .values({
      brandId,
      kind: "logo",
      storageKey: "logo.png",
      mime: "image/png",
      width: 1,
      height: 1,
      sizeBytes: 1,
    })
    .returning();
  const color = { hex: "#2B1B12", name: "Espresso", share: null };
  const [kit] = await db
    .insert(brandKit)
    .values({
      brandId,
      version: 1,
      source: "agent",
      palette: {
        mainBackground: color,
        secondaryBackground: color,
        accent: color,
        headingOnDark: color,
        lightBackground: color,
      },
      fonts: { heading, body: "inter" },
      tone: { tone: "Hangat", address: "kamu", emoji: "jarang", avoid: [] },
      logoOnDarkMediaId: logo!.id,
      logoOnLightMediaId: logo!.id,
    })
    .returning();
  const [pending] = await db
    .insert(approval)
    .values({ kind: "brand_kit", brandKitId: kit!.id, agentRunId: runId })
    .returning();
  return { runId, kitId: kit!.id, approvalId: pending!.id };
}

async function queuedJobs(runId: string) {
  const { rows } = await db.execute<{ id: string }>(
    sql`select id from pgboss.job where name = 'agent-run' and data->>'runId' = ${runId}`,
  );
  return rows.length;
}

test("a user follows the steps of their own run", async () => {
  const { client, brandId } = await seller();
  const runId = await addRun(brandId, { status: "running" });
  await db.insert(agentStep).values([
    { runId, seq: 2, toolCallId: "b", tool: "extract_palette" },
    { runId, seq: 1, toolCallId: "a", tool: "prepare_logo", status: "ok", durationMs: 900 },
  ]);

  expect(await client.agentRun.get({ runId })).toMatchObject({
    status: "running",
    steps: [
      { seq: 1, tool: "prepare_logo", status: "ok" },
      { seq: 2, tool: "extract_palette", status: "running" },
    ],
  });
});

test("a paused run is queued once, however often the user clicks", async () => {
  const { client, brandId } = await seller();
  const runId = await addRun(brandId, { status: "paused", error: "provider_quota" });

  expect(await client.agentRun.resume({ runId })).toMatchObject({ status: "queued", error: null });
  await expect(client.agentRun.resume({ runId })).rejects.toMatchObject({ code: "RUN_NOT_PAUSED" });

  expect(await client.agentRun.get({ runId })).toMatchObject({ status: "queued", error: null });
  expect(await queuedJobs(runId)).toBe(1);
});

test("approving a brand kit activates it and lets the run continue", async () => {
  const { client, brandId } = await seller();
  const { runId, kitId, approvalId } = await addProposal(brandId);

  await client.approval.decide({ approvalId, decision: "approved" });
  await expect(client.approval.decide({ approvalId, decision: "approved" })).rejects.toMatchObject({
    code: "ALREADY_DECIDED",
  });

  const kit = await db.query.brandKit.findFirst({ where: { id: kitId } });
  expect(kit).toMatchObject({ status: "approved", approvedAt: expect.any(Date) });
  expect(await client.agentRun.get({ runId })).toMatchObject({ status: "queued" });
  expect(await queuedJobs(runId)).toBe(1);
});

test("an incomplete brand kit is not approved and its run keeps waiting", async () => {
  const { client, brandId } = await seller();
  const { runId, kitId, approvalId } = await addProposal(brandId, null);

  await expect(client.approval.decide({ approvalId, decision: "approved" })).rejects.toMatchObject({
    code: "BRAND_KIT_INCOMPLETE",
    data: { missing: ["headingFont"] },
  });

  const kit = await db.query.brandKit.findFirst({ where: { id: kitId } });
  expect(kit).toMatchObject({ status: "proposed", approvedAt: null });
  expect(await client.agentRun.get({ runId })).toMatchObject({ status: "waiting_approval" });
  expect(await queuedJobs(runId)).toBe(0);
});

test("nobody reaches another user's run or approval", async () => {
  const { brandId } = await seller();
  const { runId, approvalId } = await addProposal(brandId);
  const other = (await seller()).client;

  await expect(other.agentRun.get({ runId })).rejects.toMatchObject({ code: "RUN_NOT_FOUND" });
  await expect(other.agentRun.resume({ runId })).rejects.toMatchObject({ code: "RUN_NOT_FOUND" });
  await expect(other.approval.decide({ approvalId, decision: "approved" })).rejects.toMatchObject({
    code: "APPROVAL_NOT_FOUND",
  });
});
