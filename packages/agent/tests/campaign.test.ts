import type { Database } from "@visora/db";
import { agentRun, approval } from "@visora/db/schema/agent";
import { user } from "@visora/db/schema/auth";
import { brand, brandKit, media, product } from "@visora/db/schema/brand";
import { asset, campaign } from "@visora/db/schema/campaign";
import { createTestDatabase } from "@visora/db/testing";
import { MockLanguageModelV4 } from "ai/test";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { eq } from "drizzle-orm";

import { campaignRun, createAgent } from "../src/index";

let database: Awaited<ReturnType<typeof createTestDatabase>>;
let db: Database;
beforeAll(async () => {
  database = await createTestDatabase();
  db = database.db;
});
afterAll(() => database.drop());

type Turn = Awaited<ReturnType<MockLanguageModelV4["doGenerate"]>>;

let calls = 0;
const uses = (...tools: [name: string, input?: object][]): Turn => ({
  content: tools.map(([toolName, input = {}]) => ({
    type: "tool-call",
    toolCallId: `call-${++calls}`,
    toolName,
    input: JSON.stringify(input),
  })),
  finishReason: { unified: "tool-calls", raw: undefined },
  usage: {
    inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
    outputTokens: { total: 5, text: 5, reasoning: 0 },
  },
  warnings: [],
});

const DAY = 24 * 60 * 60 * 1000;
/** The day in Jakarta, `days` from now. */
const day = (days: number) =>
  new Date(Date.now() + days * DAY + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);

const item = (changes: object = {}) => ({
  title: "Kenalan dengan rasanya",
  format: "feed",
  copy: { headline: "Kopi susu buat sore kamu", cta: "Pesan sekarang" },
  caption: "Sore-sore paling pas ditemani kopi susu.",
  publishAt: null as { date: string; time: string } | null,
  productId: null as string | null,
  ...changes,
});
const plan = (changes: object = {}) => ({
  name: "Kenalkan kopi susu",
  audience: "Mahasiswa",
  keyMessage: "Kopi susu buat sore santai",
  cta: "Pesan sekarang",
  tone: "Hangat",
  assumptions: ["Produk belum disebut."],
  period: null,
  discount: null,
  items: [item()],
  reply: null,
  ...changes,
});
const proposes = (input: object) => uses(["plan_campaign", input], ["request_approval"]);

/** A seller with an approved kit, a campaign and its queued run. */
async function newCampaign(goal: string, prices: Record<string, number | null> = {}) {
  const userId = crypto.randomUUID();
  await db.insert(user).values({ id: userId, name: "Seller", email: `${userId}@example.com` });
  const [seller] = await db
    .insert(brand)
    .values({
      ownerUserId: userId,
      name: "Kopi Senja",
      category: "food_drink",
      city: "Bogor",
      mainCustomer: "Mahasiswa",
    })
    .returning();
  const brandId = seller!.id;
  const color = { hex: "#2B1B12", name: "Espresso", share: null };
  const [kit] = await db
    .insert(brandKit)
    .values({
      brandId,
      version: 1,
      source: "agent",
      status: "approved",
      approvedAt: new Date(),
      palette: {
        mainBackground: color,
        secondaryBackground: color,
        accent: color,
        headingOnDark: color,
        lightBackground: color,
      },
      fonts: { heading: "fraunces", body: "inter" },
      tone: { tone: "Hangat", address: "kamu", emoji: "jarang", avoid: [] },
    })
    .returning();
  const products: Record<string, string> = {};
  for (const [name, priceIdr] of Object.entries(prices)) {
    const [photo] = await db
      .insert(media)
      .values({
        brandId,
        kind: "product_photo",
        storageKey: crypto.randomUUID(),
        mime: "image/png",
        width: 1,
        height: 1,
        sizeBytes: 1,
      })
      .returning();
    const [added] = await db
      .insert(product)
      .values({ brandId, photoMediaId: photo!.id, name, priceIdr })
      .returning();
    products[name] = added!.id;
  }
  const [started] = await db
    .insert(campaign)
    .values({ brandId, brandKitId: kit!.id, goal, contentLanguage: "id" })
    .returning();
  const campaignId = started!.id;
  return { brandId, campaignId, products, runId: await queueRun(brandId, campaignId) };
}

async function queueRun(brandId: string, campaignId: string) {
  const [run] = await db
    .insert(agentRun)
    .values({ brandId, campaignId, kind: "campaign" })
    .returning();
  return run!.id;
}

async function work(runId: string, ...script: Turn[]) {
  let next = 0;
  const model = new MockLanguageModelV4({
    doGenerate: async () => {
      const turn = script[next++];
      if (!turn) throw new Error("The model was called more often than the script allows");
      return turn;
    },
  });
  await createAgent({
    db,
    model,
    definitions: { campaign: campaignRun },
    log: { info() {}, error() {} },
  }).continueRun(runId, new AbortController().signal);
  const run = await db.query.agentRun.findFirst({
    where: { id: runId },
    with: { steps: { orderBy: { seq: "asc" } }, approvals: true },
  });
  return {
    run: run!,
    steps: run!.steps.map(({ tool, status }) => `${tool} ${status}`),
    /** What the model was sent before its answer number `turn`. */
    heard: (turn: number) => JSON.stringify(model.doGenerateCalls[turn]!.prompt.at(-1)),
  };
}

const saved = async (campaignId: string) =>
  (await db.query.campaign.findFirst({
    where: { id: campaignId },
    with: { assets: { orderBy: { position: "asc" } } },
  }))!;

/** What `approval.decide` in packages/api leaves behind for the worker. */
async function decide(runId: string, decision: "approved" | "rejected", note?: string) {
  await db
    .update(approval)
    .set({ decision, note, decidedAt: new Date() })
    .where(eq(approval.agentRunId, runId));
  await db.update(agentRun).set({ status: "queued" }).where(eq(agentRun.id, runId));
}

test("a goal without dates and products becomes a plan that waits for the approval", async () => {
  const { campaignId, runId } = await newCampaign("kenalkan kopi susu kami");
  const { run, steps, heard } = await work(
    runId,
    uses(["get_brand_kit"], ["get_products"]),
    proposes(plan({ items: [item(), item({ format: "story", caption: null })] })),
  );

  expect(heard(0)).toContain("kenalkan kopi susu kami");
  expect(heard(0)).toContain(day(0));
  expect(heard(1)).toContain("Hangat");
  expect(steps).toEqual([
    "get_brand_kit ok",
    "get_products ok",
    "plan_campaign ok",
    "request_approval ok",
  ]);
  // The agent panel shows these.
  expect(run.steps.slice(0, 3)).toMatchObject([
    { output: { version: 1 } },
    { output: { products: [] } },
    { output: { itemCount: 2, reply: null } },
  ]);
  expect(run).toMatchObject({ status: "waiting_approval", error: null });
  expect(run.approvals).toMatchObject([{ kind: "plan", campaignId, decision: "pending" }]);
  expect(await saved(campaignId)).toMatchObject({
    name: "Kenalkan kopi susu",
    periodStart: null,
    periodEnd: null,
    plan: { audience: "Mahasiswa", discountPercent: null, assumptions: ["Produk belum disebut."] },
    assets: [
      { position: 1, formatKey: "feed", width: 1080, height: 1350, publishAt: null },
      { position: 2, formatKey: "story", width: 1080, height: 1920, status: "planned" },
    ],
  });

  await decide(runId, "approved");
  // An empty script: the run ends without another model call.
  expect((await work(runId)).run).toMatchObject({ status: "done", error: null });
});

test("the agent is told which products have no usable photo", async () => {
  const { runId, products } = await newCampaign("Promo keripik", { Balado: 15_000, Pisang: null });
  const { photoMediaId } = (await db.query.product.findFirst({
    where: { id: products["Balado"] },
  }))!;
  await db
    .update(media)
    .set({ photoProblems: ["hand"] })
    .where(eq(media.id, photoMediaId));

  const { run } = await work(runId, uses(["get_products"]), proposes(plan()));
  expect(run.steps[0]).toMatchObject({
    output: {
      products: [
        { name: "Balado", priceIdr: 15_000, hasUsablePhoto: false },
        { name: "Pisang", priceIdr: null, hasUsablePhoto: true },
      ],
    },
  });
});

test("dates in the goal become a period and publish times in Jakarta", async () => {
  const { campaignId, runId, products } = await newCampaign(
    "Diskon 20% kopi susu mulai  Jumat, 3 hari",
    { "Kopi Susu": 25_000 },
  );
  const { run } = await work(
    runId,
    proposes(
      plan({
        period: { start: day(2), end: day(4), goalSays: "Mulai Jumat, 3 hari" },
        discount: { percent: 20, goalSays: "diskon 20%" },
        items: [
          item({
            copy: { headline: "Kopi Susu cuma Rp20.000", subline: "Hemat 5rb, diskon 20%" },
            publishAt: { date: day(1), time: "18:30" },
            productId: products["Kopi Susu"],
          }),
        ],
      }),
    ),
  );

  expect(run.status).toBe("waiting_approval");
  expect(await saved(campaignId)).toMatchObject({
    periodStart: day(2),
    periodEnd: day(4),
    plan: { discountPercent: 20 },
    assets: [{ productId: products["Kopi Susu"], publishAt: new Date(`${day(1)}T18:30:00+07:00`) }],
  });
});

test("facts nobody gave are refused, and the model is told all of them at once", async () => {
  const { campaignId, runId, products } = await newCampaign("Promo kopi susu", {
    "Kopi Susu": 25_000,
    "Kopi Pandan": 28_000,
  });
  const { run, steps, heard } = await work(
    runId,
    proposes(
      plan({
        period: { start: day(1), end: day(1), goalSays: "besok" },
        discount: { percent: 20, goalSays: "diskon 20%" },
        items: [
          item({ copy: { headline: "Cuma Rp15.000" } }),
          item({ copy: { headline: "100% arabika" }, productId: crypto.randomUUID() }),
          item({ copy: { headline: "Rp28.000" }, productId: products["Kopi Susu"] }),
          item({ publishAt: { date: day(-1), time: "09:00" } }),
        ],
      }),
    ),
    proposes(plan({ items: [item({ publishAt: { date: day(1), time: "09:00" } })] })),
    proposes(plan({ items: [item({ format: "reel" })] })),
    proposes(plan({ items: Array.from({ length: 7 }, () => item()) })),
    // Another product's price is fine in the caption, where the text says which one it is.
    proposes(
      plan({
        items: [item({ caption: "Kopi Pandan Rp28.000", productId: products["Kopi Susu"] })],
      }),
    ),
  );

  for (const problem of [
    `period.goalSays: \\"besok\\" is not in the goal`,
    `discount.goalSays: \\"diskon 20%\\" is not in the goal`,
    "items[0] title and copy: Rp15.000 is not a known amount",
    "items[1] title and copy: the seller never said 100%",
    "items[1].productId: no such product",
    "items[2] title and copy: Rp28.000 is not a known amount. Amounts allowed here: Rp25.000",
    "items[3].publishAt is in the past",
  ]) {
    expect(heard(1)).toContain(problem);
  }
  expect(heard(2)).toContain("the plan has no period");
  expect(steps.slice(0, 8).every((step) => step.endsWith("error"))).toBe(true);
  expect(run.status).toBe("waiting_approval");
  expect((await saved(campaignId)).assets).toHaveLength(1);
});

test("a discount has the size the seller named", async () => {
  const { runId } = await newCampaign("Diskon 20% semua kopi");
  const discount = { percent: 25, goalSays: "Diskon 20%" };
  const { heard } = await work(runId, proposes(plan({ discount })), proposes(plan()));
  expect(heard(1)).toContain("does not say 25%");
});

test("after a note the model gets the plan as the seller left it", async () => {
  const { campaignId, runId } = await newCampaign("Kenalkan kopi susu", { "Kopi Susu": 25_000 });
  await work(runId, proposes(plan({ items: [item(), item({ title: "Kedua" }), item()] })));

  const [first, second, third] = (await saved(campaignId)).assets;
  const publishAt = new Date(Date.now() + 3 * DAY);
  await db
    .update(asset)
    .set({ copy: { headline: "Ngopi 18rb aja" }, publishAt, changedByUser: true })
    .where(eq(asset.id, first!.id));
  await db.delete(asset).where(eq(asset.id, third!.id));
  await decide(runId, "rejected", "Tambah diskon 10% di item kedua");

  const [date, time] = new Date(publishAt.getTime() + 7 * 60 * 60 * 1000).toISOString().split("T");
  const kept = item({
    copy: { headline: "Ngopi 18rb aja" },
    publishAt: { date, time: time!.slice(0, 5) },
  });
  const changed = plan({
    discount: { percent: 10, goalSays: "diskon 10%" },
    items: [kept, item({ title: "Kedua", copy: { headline: "Diskon 10%, jadi Rp22.500" } })],
    reply: "Diskon 10% sudah saya tambahkan di “Kedua”. Yang lain tetap.",
  });
  const again = await work(
    runId,
    // Asking again without a new plan is not enough.
    uses(["request_approval"]),
    proposes(changed),
  );

  const told = again.heard(0);
  expect(told).toContain("Tambah diskon 10% di item kedua");
  expect(told).toContain("Ngopi 18rb aja");
  expect(told.match(/"changedBySeller":true/g)).toHaveLength(1);
  expect(told.match(/"changedBySeller":false/g)).toHaveLength(1);
  expect(again.heard(1)).toContain("Call plan_campaign first");
  expect(again.run.status).toBe("waiting_approval");
  expect(again.run.approvals.map(({ decision }) => decision).sort()).toEqual([
    "pending",
    "rejected",
  ]);
  expect(again.run.steps.at(-2)!.output).toEqual({ itemCount: 2, reply: changed.reply });
  const { assets, plan: summary } = await saved(campaignId);
  expect(summary).not.toHaveProperty("reply");
  expect(summary!.discountPercent).toBe(10);
  expect(assets.map(({ copy }) => copy.headline)).toEqual([
    "Ngopi 18rb aja",
    "Diskon 10%, jadi Rp22.500",
  ]);
  expect(assets.map(({ id }) => id)).not.toContain(second!.id);

  // The seller's price stays theirs when the discount changes once more.
  await decide(runId, "rejected", "diskonnya 20% saja");
  const last = await work(
    runId,
    proposes(
      plan({
        discount: { percent: 20, goalSays: "20% saja" },
        items: [kept],
        reply: "Diskonnya sekarang 20%.",
      }),
    ),
  );
  expect(last.heard(0).match(/"changedBySeller":true/g)).toHaveLength(1);
  expect(last.steps.at(-1)).toBe("request_approval ok");
});

test("a price from the old discount does not survive a new one", async () => {
  const { runId } = await newCampaign("Diskon 20% kopi susu", { "Kopi Susu": 25_000 });
  const cheap = [item({ copy: { headline: "Cuma Rp20.000" } })];
  await work(
    runId,
    proposes(plan({ discount: { percent: 20, goalSays: "Diskon 20%" }, items: cheap })),
  );
  await decide(runId, "rejected", "diskonnya 10% saja");

  const discount = { percent: 10, goalSays: "10% saja" };
  const { heard } = await work(
    runId,
    proposes(plan({ discount, items: cheap })),
    proposes(plan({ discount, reply: "Harganya jadi Rp15.000." })),
    proposes(plan({ discount, reply: "Harganya jadi Rp22.500." })),
  );
  expect(heard(1)).toContain("Rp20.000 is not a known amount");
  // The seller also hears what changed, and that has to be true as well.
  expect(heard(1)).toContain("reply: the seller asked for a change");
  expect(heard(2)).toContain("reply: Rp15.000 is not a known amount");
});

test("a goal that does not fit ends the run without a plan", async () => {
  const { campaignId, runId } = await newCampaign("kerjakan PR matematika saya");
  const { run, steps } = await work(runId, uses(["decline_goal", { reason: "Homework" }]));

  expect(run).toMatchObject({ status: "failed", error: "goal_declined", approvals: [] });
  expect(steps).toEqual(["decline_goal ok"]);
  expect((await saved(campaignId)).plan).toBeNull();
});

test("a new run after a failure continues with the plan and the notes there are", async () => {
  const { brandId, campaignId, runId } = await newCampaign("Kenalkan kopi susu");
  await work(runId, proposes(plan({ name: "Rencana pertama" })));
  await decide(runId, "rejected", "Lebih lucu");
  await db.update(agentRun).set({ status: "failed" }).where(eq(agentRun.id, runId));

  const { heard, run } = await work(
    await queueRun(brandId, campaignId),
    uses(["decline_goal", { reason: "Not funny" }]),
    proposes(plan({ reply: "Semua judul saya buat lebih lucu." })),
  );
  expect(heard(0)).toContain("Rencana pertama");
  expect(heard(0)).toContain("Lebih lucu");
  expect(heard(1)).toContain("has a plan already");
  expect(run.status).toBe("waiting_approval");
});

test("a run that was ended in the meantime changes no plan", async () => {
  const { campaignId, runId } = await newCampaign("Kenalkan kopi susu");
  await db.update(agentRun).set({ status: "failed" }).where(eq(agentRun.id, runId));
  const run = (await db.query.agentRun.findFirst({ where: { id: runId } }))!;
  const context = { db, run, signal: new AbortController().signal, fail() {} };

  await expect(campaignRun.tools.plan_campaign!.execute(plan(), context)).rejects.toThrow("ended");
  expect((await saved(campaignId)).assets).toEqual([]);
});
