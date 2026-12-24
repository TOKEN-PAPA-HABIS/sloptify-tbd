import type { Database } from "@visora/db";
import { agentRun, agentStep, approval } from "@visora/db/schema/agent";
import { brandKit, media } from "@visora/db/schema/brand";
import { createTestDatabase } from "@visora/db/testing";
import { type RunQueue, createRunQueue } from "@visora/jobs";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";

import { type MediaKind, type Palette, withShares } from "../src/contracts/brand";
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

const measured = [
  { hex: "#2B1B12", share: 42 },
  { hex: "#E8833A", share: 14 },
];
const colors = {
  mainBackground: { hex: "#2B1B12", name: "Espresso" },
  secondaryBackground: { hex: "#6B4226", name: "Kopi" },
  accent: { hex: "#E8833A", name: "Senja" },
  headingOnDark: { hex: "#F5E6CC", name: "Krem" },
  lightBackground: { hex: "#FFF8EE", name: "Susu" },
};
const tone = { tone: "Hangat", address: "kamu", emoji: "jarang", avoid: [] };
const fonts = { heading: "fraunces", body: "inter" } as const;

async function addMedia(brandId: string, kind: MediaKind) {
  const [file] = await db
    .insert(media)
    .values({
      brandId,
      kind,
      storageKey: crypto.randomUUID(),
      mime: "image/png",
      width: 1,
      height: 1,
      sizeBytes: 1,
    })
    .returning();
  return file!.id;
}

async function seller({ pastPosts = 3 } = {}) {
  const client = await signedInClient(db, { runs });
  const { id: brandId } = await client.brand.save({
    name: "Kopi Senja",
    category: "food_drink",
    city: "Bogor",
    mainCustomer: "Mahasiswa",
  });
  const logoId = await addMedia(brandId, "logo");
  for (let i = 0; i < pastPosts; i++) await addMedia(brandId, "past_post");
  return { client, brandId, logoId };
}
type Seller = Awaited<ReturnType<typeof seller>>;

/** Leaves behind what the worker does once the agent has proposed a kit. */
async function propose(
  { brandId, logoId }: Seller,
  runId: string,
  changes: Partial<typeof brandKit.$inferInsert> = {},
) {
  const [last] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(brandKit)
    .where(eq(brandKit.brandId, brandId));
  await db.insert(agentStep).values([
    {
      runId,
      seq: 1,
      toolCallId: "a",
      tool: "prepare_logo",
      status: "ok",
      output: { logoOnDarkMediaId: null, logoOnLightMediaId: logoId },
    },
    {
      runId,
      seq: 2,
      toolCallId: "b",
      tool: "extract_palette",
      status: "ok",
      output: { colors: measured },
    },
  ]);
  const [kit] = await db
    .insert(brandKit)
    .values({
      brandId,
      version: last!.count + 1,
      source: "agent",
      palette: withShares(colors, measured),
      fonts,
      tone,
      logoOnDarkMediaId: logoId,
      logoOnLightMediaId: logoId,
      ...changes,
    })
    .returning();
  await db.insert(approval).values({ kind: "brand_kit", brandKitId: kit!.id, agentRunId: runId });
  await db.update(agentRun).set({ status: "waiting_approval" }).where(eq(agentRun.id, runId));
  return kit!.id;
}

async function sellerInReview(changes?: Partial<typeof brandKit.$inferInsert>) {
  const owner = await seller();
  const { runId } = await owner.client.brandKit.startReading();
  return { ...owner, runId, kitId: await propose(owner, runId, changes) };
}

async function review(client: Seller["client"]) {
  const current = await client.brandKit.current();
  if (current.state !== "review") throw new Error(`Expected a proposal, got "${current.state}"`);
  return current;
}

const shares = (palette: Palette) => Object.values(palette).map(({ share }) => share);

test("reading needs a brand, a logo and three past posts, and starts once", async () => {
  const stranger = await signedInClient(db, { runs });
  await expect(stranger.brandKit.startReading()).rejects.toMatchObject({ code: "BRAND_REQUIRED" });

  const { client, brandId } = await seller({ pastPosts: 2 });
  await expect(client.brandKit.startReading()).rejects.toMatchObject({
    code: "FILES_MISSING",
    data: { missing: ["past_posts"] },
  });
  await addMedia(brandId, "past_post");

  const clicks = await Promise.allSettled([
    client.brandKit.startReading(),
    client.brandKit.startReading(),
  ]);
  expect(clicks.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
  expect(clicks.find(({ status }) => status === "rejected")).toMatchObject({
    reason: { code: "READ_ACTIVE" },
  });
  const { rows } = await db.execute<{ id: string }>(
    sql`select job.id from pgboss.job join agent_run on agent_run.id::text = data->>'runId' where brand_id = ${brandId}`,
  );
  expect(rows).toHaveLength(1);
});

test("while the agent reads, the page follows the stages and sees what is found", async () => {
  const { client, logoId } = await seller();
  const { runId } = await client.brandKit.startReading();
  expect(await client.brandKit.current()).toMatchObject({
    state: "reading",
    pastPostCount: 3,
    stage: "prepare_logo",
    run: { id: runId, status: "queued" },
    found: { logoOnDark: null, logoOnLight: null, colors: null },
  });

  await db.update(agentRun).set({ status: "running" }).where(eq(agentRun.id, runId));
  await db.insert(agentStep).values([
    {
      runId,
      seq: 1,
      toolCallId: "a",
      tool: "prepare_logo",
      status: "ok",
      output: { logoOnDarkMediaId: null, logoOnLightMediaId: logoId },
    },
    { runId, seq: 2, toolCallId: "b", tool: "extract_palette" },
  ]);
  expect(await client.brandKit.current()).toMatchObject({
    state: "reading",
    stage: "extract_palette",
    found: { logoOnDark: null, logoOnLight: { id: logoId }, colors: null },
  });

  await db
    .update(agentStep)
    .set({ status: "ok", output: { colors: measured } })
    .where(eq(agentStep.toolCallId, "b"));
  expect(await client.brandKit.current()).toMatchObject({
    stage: "propose_brand_kit",
    found: { colors: measured },
  });
});

test("a failed run can start again, a paused one is resumed", async () => {
  const { client } = await seller();
  const { runId } = await client.brandKit.startReading();
  await db
    .update(agentRun)
    .set({ status: "paused", error: "provider_quota" })
    .where(eq(agentRun.id, runId));
  expect(await client.brandKit.current()).toMatchObject({ state: "paused", run: { id: runId } });
  await expect(client.brandKit.startReading()).rejects.toMatchObject({ code: "READ_ACTIVE" });

  await db
    .update(agentRun)
    .set({ status: "failed", error: "unexpected" })
    .where(eq(agentRun.id, runId));
  expect(await client.brandKit.current()).toMatchObject({ state: "failed" });
  await client.brandKit.startReading();
  expect(await client.brandKit.current()).toMatchObject({ state: "reading" });
});

test("changes before the approval stay on the proposed version, with each colour's share", async () => {
  const { client, kitId, brandId } = await sellerInReview();
  const variant = await addMedia(brandId, "logo_variant");

  // The accent and the main background swap places, and one colour is new.
  const swapped = {
    ...colors,
    mainBackground: colors.accent,
    accent: colors.mainBackground,
    lightBackground: { hex: "#ffffff", name: "Putih" },
  };
  const saved = await client.brandKit.save({
    brandKitId: kitId,
    palette: swapped,
    logoOnDarkMediaId: variant,
  });

  expect(saved).toMatchObject({ id: kitId, version: 1, status: "proposed", tone, fonts });
  expect(shares(saved.palette)).toEqual([14, null, 42, null, null]);
  expect(saved.logoOnDark?.id).toBe(variant);
  expect((await review(client)).brandKit).toMatchObject({ id: kitId, palette: saved.palette });

  // Changing it back later still finds the measured share.
  const restored = await client.brandKit.save({ brandKitId: kitId, palette: colors });
  expect(shares(restored.palette)).toEqual([42, null, 14, null, null]);
});

test("a change after the approval creates the next version", async () => {
  const { client, kitId } = await sellerInReview();
  const { approvalId } = await review(client);
  await client.approval.decide({ approvalId, decision: "approved" });
  await expect(client.brandKit.startReading()).rejects.toMatchObject({
    code: "BRAND_KIT_APPROVED",
  });

  const next = await client.brandKit.save({ brandKitId: kitId, tone: { ...tone, emoji: "tidak" } });

  expect(next).toMatchObject({ version: 2, status: "approved", source: "user", fonts });
  expect(await client.brandKit.current()).toMatchObject({
    state: "approved",
    brandKit: { id: next.id, tone: { emoji: "tidak" } },
  });
  const first = await db.query.brandKit.findFirst({ where: { id: kitId } });
  expect(first).toMatchObject({ version: 1, status: "approved", tone });

  // The old version is history now, and an approved one is never incomplete.
  await expect(client.brandKit.save({ brandKitId: kitId, tone })).rejects.toMatchObject({
    code: "BRAND_KIT_NOT_CURRENT",
  });
  await expect(
    client.brandKit.save({ brandKitId: next.id, fonts: { heading: null, body: "inter" } }),
  ).rejects.toMatchObject({ code: "BRAND_KIT_INCOMPLETE", data: { missing: ["headingFont"] } });
});

test("a proposal without a font or logo says what is missing until the seller adds it", async () => {
  const { client, kitId, logoId } = await sellerInReview({
    fonts: { heading: null, body: "inter" },
    logoOnDarkMediaId: null,
  });
  const { approvalId, brandKit: kit } = await review(client);
  expect(kit.missing).toEqual(["logoOnDark", "headingFont"]);
  await expect(client.approval.decide({ approvalId, decision: "approved" })).rejects.toMatchObject({
    code: "BRAND_KIT_INCOMPLETE",
  });

  await client.brandKit.save({ brandKitId: kitId, fonts, logoOnDarkMediaId: logoId });
  await client.approval.decide({ approvalId, decision: "approved" });
  expect(await client.brandKit.current()).toMatchObject({
    state: "approved",
    brandKit: { missing: [] },
  });
});

test("re-reading rejects the proposal, at most three times a day", async () => {
  const owner = await sellerInReview();
  const { client, brandId } = owner;
  for (const left of [3, 2, 1]) {
    const { rereadsLeft, approvalId } = await review(client);
    expect(rereadsLeft).toBe(left);

    // A re-read that fails is not counted.
    if (left === 2) {
      const failed = await client.brandKit.reread();
      await db.update(agentRun).set({ status: "failed" }).where(eq(agentRun.id, failed.runId));
      await propose(owner, (await client.brandKit.startReading()).runId);
      continue;
    }
    const { runId } = await client.brandKit.reread();
    expect(await client.brandKit.current()).toMatchObject({ state: "reading", run: { id: runId } });
    await expect(
      client.approval.decide({ approvalId, decision: "approved" }),
    ).rejects.toMatchObject({ code: "ALREADY_DECIDED" });
    await expect(client.brandKit.reread()).rejects.toMatchObject({ code: "NO_PROPOSAL" });
    await propose(owner, runId);
  }
  expect((await review(client)).rereadsLeft).toBe(0);
  await expect(client.brandKit.reread()).rejects.toMatchObject({ code: "REREAD_LIMIT" });

  const kits = await db.query.brandKit.findMany({
    where: { brandId },
    orderBy: { version: "asc" },
  });
  expect(kits.map(({ status }) => status)).toEqual([
    "rejected",
    "rejected",
    "rejected",
    "proposed",
  ]);

  // The next day starts at midnight in Jakarta, not in UTC.
  await db
    .update(agentRun)
    .set({
      createdAt: sql`(date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta') - interval '1 minute'`,
    })
    .where(eq(agentRun.brandId, brandId));
  expect((await review(client)).rereadsLeft).toBe(3);
});

test("a seller fills in the kit by hand, which ends a waiting proposal", async () => {
  const { client, kitId, logoId, runId, brandId } = await sellerInReview();
  const input = {
    palette: colors,
    fonts,
    tone,
    logoOnDarkMediaId: logoId,
    logoOnLightMediaId: logoId,
  };
  await expect(
    client.brandKit.createManually({
      ...input,
      logoOnDarkMediaId: await addMedia(brandId, "past_post"),
    }),
  ).rejects.toMatchObject({ code: "MEDIA_NOT_FOUND" });

  const created = await client.brandKit.createManually(input);

  expect(created).toMatchObject({ version: 2, status: "approved", source: "user", missing: [] });
  expect(await client.brandKit.current()).toMatchObject({
    state: "approved",
    brandKit: { id: created.id },
  });
  expect(await db.query.brandKit.findFirst({ where: { id: kitId } })).toMatchObject({
    status: "rejected",
  });
  expect(await client.agentRun.get({ runId })).toMatchObject({ status: "done" });
});

test("filling in by hand needs no past posts and creates no run", async () => {
  const { client, logoId, brandId } = await seller({ pastPosts: 0 });
  await client.brandKit.createManually({
    palette: colors,
    fonts,
    tone,
    logoOnDarkMediaId: logoId,
    logoOnLightMediaId: logoId,
  });
  expect(await db.query.agentRun.findFirst({ where: { brandId } })).toBeUndefined();
});

test("nobody changes another brand's kit or uses its files", async () => {
  const { kitId, logoId } = await sellerInReview();
  const other = await sellerInReview();

  await expect(other.client.brandKit.save({ brandKitId: kitId, tone })).rejects.toMatchObject({
    code: "BRAND_KIT_NOT_CURRENT",
  });
  await expect(
    other.client.brandKit.save({ brandKitId: other.kitId, logoOnDarkMediaId: logoId }),
  ).rejects.toMatchObject({ code: "MEDIA_NOT_FOUND" });
});
