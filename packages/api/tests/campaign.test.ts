import type { Database } from "@visora/db";
import { agentRun, agentStep, approval } from "@visora/db/schema/agent";
import { brandKit, media, product } from "@visora/db/schema/brand";
import { asset, campaign } from "@visora/db/schema/campaign";
import { createTestDatabase } from "@visora/db/testing";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { eq } from "drizzle-orm";

import type { PlanItemInput } from "../src/contracts/campaign";
import { noQueue, signedInClient } from "./client";

let database: Awaited<ReturnType<typeof createTestDatabase>>;
let db: Database;
beforeAll(async () => {
  database = await createTestDatabase();
  db = database.db;
});
afterAll(() => database.drop());

const GOAL = "Diskon 20% semua kopi susu";

async function seller({ approvedKit = true } = {}) {
  const queued: string[] = [];
  const client = await signedInClient(db, {
    jobs: { ...noQueue, enqueueRun: async (_, runId) => void queued.push(runId) },
  });
  const { id: brandId } = await client.brand.save({
    name: "Kopi Senja",
    category: "food_drink",
    city: "Bogor",
    mainCustomer: "Mahasiswa",
  });
  const color = { hex: "#2B1B12", name: "Espresso", share: null };
  await db.insert(brandKit).values({
    brandId,
    version: 1,
    source: "agent",
    status: approvedKit ? "approved" : "proposed",
    palette: {
      mainBackground: color,
      secondaryBackground: color,
      accent: color,
      headingOnDark: color,
      lightBackground: color,
    },
    fonts: { heading: "fraunces", body: "inter" },
    tone: { tone: "Hangat", address: "kamu", emoji: "jarang", avoid: [] },
  });
  return { client, brandId, queued };
}

async function addProduct(brandId: string) {
  const [photo] = await db
    .insert(media)
    .values({
      brandId,
      kind: "product_photo",
      storageKey: `brands/${brandId}/kopi.jpg`,
      mime: "image/jpeg",
      width: 1,
      height: 1,
      sizeBytes: 1,
    })
    .returning();
  const [added] = await db
    .insert(product)
    .values({ brandId, photoMediaId: photo!.id, name: "Es Kopi Susu", priceIdr: 25_000 })
    .returning();
  return added!.id;
}

const item = (values: Partial<PlanItemInput> = {}): PlanItemInput => ({
  title: "Pengumuman",
  format: "feed",
  copy: { headline: "Diskon 20%" },
  caption: null,
  publishAt: null,
  productId: null,
  ...values,
});

/** What the agent leaves behind when it asks for the **Approval** of a plan. */
async function proposePlan(campaignId: string, { items = 1 } = {}) {
  await db
    .update(campaign)
    .set({
      name: "Promo kopi susu",
      plan: {
        audience: "Mahasiswa",
        keyMessage: "Diskon 20%",
        cta: "Pesan sekarang",
        tone: "Hangat",
        discountPercent: 20,
        assumptions: [],
      },
    })
    .where(eq(campaign.id, campaignId));
  if (items > 0) {
    await db.insert(asset).values(
      Array.from({ length: items }, (_, index) => ({
        campaignId,
        position: index + 1,
        title: `Item ${index + 1}`,
        formatKey: "feed",
        width: 1080,
        height: 1350,
        copy: { headline: "Diskon 20%" },
      })),
    );
  }
  const [run] = await db
    .update(agentRun)
    .set({ status: "waiting_approval" })
    .where(eq(agentRun.campaignId, campaignId))
    .returning();
  const [pending] = await db
    .insert(approval)
    .values({ kind: "plan", campaignId, agentRunId: run!.id })
    .returning();
  return { approvalId: pending!.id, runId: run!.id };
}

async function reviewing(options?: { items?: number }) {
  const owner = await seller();
  const { campaignId } = await owner.client.campaign.start({ goal: GOAL });
  return { ...owner, campaignId, ...(await proposePlan(campaignId, options)) };
}

test("a campaign starts from a goal and queues its run", async () => {
  const { client, queued } = await seller();
  const { campaignId } = await client.campaign.start({ goal: GOAL });

  const started = await client.campaign.get({ campaignId });
  expect(started).toMatchObject({
    state: "planning",
    goal: GOAL,
    contentLanguage: "id",
    plan: null,
    run: { status: "queued" },
  });
  expect(queued).toEqual([started.run.id]);
});

test("a campaign needs an approved brand kit", async () => {
  const { client } = await seller({ approvedKit: false });
  await expect(client.campaign.start({ goal: GOAL })).rejects.toMatchObject({
    code: "BRAND_KIT_REQUIRED",
  });
});

test("a campaign that never got a plan does not count towards the limit of the month", async () => {
  const { client } = await seller();
  const ids: string[] = [];
  for (let i = 0; i < 5; i++) ids.push((await client.campaign.start({ goal: GOAL })).campaignId);
  await expect(client.campaign.start({ goal: GOAL })).rejects.toMatchObject({
    code: "CAMPAIGN_LIMIT",
  });

  const failed = { status: "failed", error: "unexpected" } as const;
  await db.update(agentRun).set(failed).where(eq(agentRun.campaignId, ids[0]!));
  expect(await client.campaign.list()).toMatchObject({ quota: { used: 4, limit: 5 } });
  await client.campaign.start({ goal: GOAL });

  // The limit is full again, so the failed one cannot come back.
  await expect(client.campaign.retry({ campaignId: ids[0]! })).rejects.toMatchObject({
    code: "CAMPAIGN_LIMIT",
  });
});

test("a failed plan is tried again, with another goal", async () => {
  const { client, queued } = await seller();
  const { campaignId } = await client.campaign.start({ goal: "Kerjakan PR saya" });
  await expect(client.campaign.retry({ campaignId })).rejects.toMatchObject({
    code: "CAMPAIGN_NOT_FAILED",
  });
  await db
    .update(agentRun)
    .set({ status: "failed", error: "goal_declined" })
    .where(eq(agentRun.campaignId, campaignId));
  expect(await client.campaign.get({ campaignId })).toMatchObject({
    state: "failed",
    run: { error: "goal_declined" },
  });

  await client.campaign.retry({ campaignId, goal: GOAL });
  expect(await client.campaign.get({ campaignId })).toMatchObject({
    state: "planning",
    goal: GOAL,
  });
  expect(queued).toHaveLength(2);
});

test("items are added, changed and removed while the plan waits", async () => {
  const { client, brandId, campaignId } = await reviewing();
  const productId = await addProduct(brandId);
  const publishAt = new Date(Date.now() + 60 * 60 * 1000);

  const added = await client.campaign.addItem({ campaignId, item: item({ title: "Baru" }) });
  expect(added).toMatchObject({ title: "Baru", format: "feed", publishAt: null, product: null });

  const saved = await client.campaign.saveItem({
    campaignId,
    itemId: added.id,
    changes: { format: "story", publishAt, productId },
  });
  expect(saved.product?.photoUrl).toContain("kopi.jpg");
  expect(saved).toMatchObject({
    title: "Baru",
    format: "story",
    publishAt,
    product: { name: "Es Kopi Susu", priceIdr: 25_000 },
  });

  // A publish time can be taken off again.
  const undated = await client.campaign.saveItem({
    campaignId,
    itemId: added.id,
    changes: { publishAt: null },
  });
  expect(undated).toMatchObject({ publishAt: null, format: "story" });

  // The agent keeps the items marked like this when it makes the plan again.
  const items = await db.query.asset.findMany({ where: { campaignId } });
  expect(items.filter((row) => row.changedByUser).map(({ id }) => id)).toEqual([added.id]);

  const [first] = (await client.campaign.get({ campaignId })).plan!.items;
  await client.campaign.removeItem({ campaignId, itemId: first!.id });
  const { plan } = await client.campaign.get({ campaignId });
  expect(plan!.items.map(({ title }) => title)).toEqual(["Baru"]);
});

test("an item cannot use a past time, an unknown product or a seventh place", async () => {
  const { client, campaignId } = await reviewing({ items: 5 });
  const add = (values: Partial<PlanItemInput>) =>
    client.campaign.addItem({ campaignId, item: item(values) });
  const other = await seller();
  const foreignProduct = await addProduct(other.brandId);

  await expect(add({ publishAt: new Date(Date.now() - 1000) })).rejects.toMatchObject({
    code: "PUBLISH_TIME_PAST",
  });
  await expect(add({ productId: foreignProduct })).rejects.toMatchObject({
    code: "PRODUCT_NOT_FOUND",
  });
  // Two at once: only one still fits.
  const results = await Promise.allSettled([add({}), add({})]);
  expect(results.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
  await expect(add({})).rejects.toMatchObject({ code: "PLAN_FULL" });
});

test("an approved plan lets the run continue and cannot be changed", async () => {
  const { client, campaignId, approvalId, runId, queued } = await reviewing();
  await client.approval.decide({ approvalId, decision: "approved" });

  expect(await client.campaign.get({ campaignId })).toMatchObject({ state: "plan_approved" });
  expect(queued).toEqual([runId, runId]);
  await expect(client.campaign.addItem({ campaignId, item: item() })).rejects.toMatchObject({
    code: "PLAN_NOT_IN_REVIEW",
  });
  await expect(client.approval.decide({ approvalId, decision: "approved" })).rejects.toMatchObject({
    code: "ALREADY_DECIDED",
  });
});

test("a plan without items is not approved and keeps waiting", async () => {
  const { client, campaignId, approvalId } = await reviewing({ items: 0 });
  await expect(client.approval.decide({ approvalId, decision: "approved" })).rejects.toMatchObject({
    code: "PLAN_EMPTY",
  });
  expect(await client.campaign.get({ campaignId })).toMatchObject({ state: "plan_review" });
});

test("a plan goes back to the agent with a note, at most twice", async () => {
  const { client, campaignId, approvalId, runId } = await reviewing();
  const ask = (id: string, note: string) =>
    client.approval.decide({ approvalId: id, decision: "rejected", note });
  /** The agent finishes the next plan. */
  const nextPlan = async () => {
    await db.update(agentRun).set({ status: "waiting_approval" }).where(eq(agentRun.id, runId));
    const [next] = await db
      .insert(approval)
      .values({ kind: "plan", campaignId, agentRunId: runId })
      .returning();
    return next!.id;
  };

  await ask(approvalId, "Story pindah ke malam");
  // The old plan stays visible while the agent works.
  expect(await client.campaign.get({ campaignId })).toMatchObject({
    state: "planning",
    plan: { name: "Promo kopi susu" },
    changeRequests: [{ note: "Story pindah ke malam" }],
  });

  const second = await nextPlan();
  expect(await client.campaign.get({ campaignId })).toMatchObject({ changesLeft: 1 });
  await ask(second, "Judul lebih pendek");

  const third = await nextPlan();
  expect(await client.campaign.get({ campaignId })).toMatchObject({ changesLeft: 0 });
  await expect(ask(third, "Sekali lagi")).rejects.toMatchObject({ code: "PLAN_CHANGE_LIMIT" });
  await client.approval.decide({ approvalId: third, decision: "approved" });
});

test("a finished step says what it found, and a failed one does not", async () => {
  const { client, campaignId, runId } = await reviewing();
  const step = (seq: number, tool: (typeof agentStep.$inferInsert)["tool"], output: unknown) => ({
    runId,
    seq,
    tool,
    output,
    toolCallId: `call-${seq}`,
    status: "ok" as const,
  });
  await db.insert(agentStep).values([
    step(1, "get_brand_kit", { version: 2, tone: { tone: "Hangat" } }),
    step(2, "get_products", { products: [{ name: "Es Kopi Susu" }, { name: "Es Kopi Pandan" }] }),
    { ...step(3, "plan_campaign", { error: "The plan was not saved" }), status: "error" },
    step(4, "plan_campaign", { itemCount: 4, reply: "Story saya pindahkan ke malam." }),
    step(5, "request_approval", null),
    // Saved before the agent panel existed.
    step(6, "get_brand_kit", { tone: { tone: "Hangat" } }),
  ]);

  const { steps } = await client.campaign.get({ campaignId });
  expect(steps.map(({ result }) => result)).toEqual([
    { type: "brand_kit", version: 2 },
    { type: "products", count: 2 },
    null,
    { type: "plan", itemCount: 4, reply: "Story saya pindahkan ke malam." },
    null,
    null,
  ]);
  expect(steps[2]).not.toHaveProperty("output");
});

test("after a retry the steps up to the last plan the user saw are still there", async () => {
  const { client, campaignId, approvalId, runId } = await reviewing();
  const tools = async (id: string, ...names: (typeof agentStep.$inferInsert)["tool"][]) => {
    for (const [index, tool] of names.entries()) {
      const seq = (await db.$count(agentStep, eq(agentStep.runId, id))) + 1;
      await db
        .insert(agentStep)
        .values({ runId: id, seq, tool, toolCallId: `call-${index}`, status: "ok" });
    }
  };
  await tools(runId, "get_products", "plan_campaign", "request_approval");
  await client.approval.decide({ approvalId, decision: "rejected", note: "Lebih lucu" });
  // The next plan was saved, but the run failed before the user saw it.
  await tools(runId, "plan_campaign");
  await db
    .update(agentRun)
    .set({ status: "failed", error: "unexpected" })
    .where(eq(agentRun.id, runId));
  expect(await client.campaign.get({ campaignId })).toMatchObject({ changesLeft: 1 });
  expect((await client.campaign.list()).campaigns).toMatchObject([{ error: "unexpected" }]);

  await client.campaign.retry({ campaignId });
  const retried = await client.campaign.get({ campaignId });
  expect(retried.run.steps).toEqual([]);
  await tools(retried.run.id, "get_brand_kit");
  const { steps } = await client.campaign.get({ campaignId });
  expect(steps.map(({ tool }) => tool)).toEqual([
    "get_products",
    "plan_campaign",
    "request_approval",
    "get_brand_kit",
  ]);
});

test("nobody reaches another account's campaign", async () => {
  const { campaignId, approvalId, client: owner } = await reviewing();
  const { client } = await seller();
  const notFound = { code: "CAMPAIGN_NOT_FOUND" };
  const itemId = (await owner.campaign.get({ campaignId })).plan!.items[0]!.id;

  await expect(client.campaign.get({ campaignId })).rejects.toMatchObject(notFound);
  await expect(client.campaign.retry({ campaignId })).rejects.toMatchObject(notFound);
  await expect(client.campaign.addItem({ campaignId, item: item() })).rejects.toMatchObject(
    notFound,
  );
  await expect(client.campaign.removeItem({ campaignId, itemId })).rejects.toMatchObject(notFound);
  await expect(client.approval.decide({ approvalId, decision: "approved" })).rejects.toMatchObject({
    code: "APPROVAL_NOT_FOUND",
  });
  expect((await client.campaign.list()).campaigns).toEqual([]);

  // Nor an item of another campaign through one's own.
  const mine = await reviewing();
  await expect(
    mine.client.campaign.removeItem({ campaignId: mine.campaignId, itemId }),
  ).rejects.toMatchObject({ code: "PLAN_ITEM_NOT_FOUND" });
});
