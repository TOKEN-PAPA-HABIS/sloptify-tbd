import type { Database } from "@visora/db";
import { agentRun, approval } from "@visora/db/schema/agent";
import { user } from "@visora/db/schema/auth";
import { brand, brandKit, media } from "@visora/db/schema/brand";
import { createTestDatabase } from "@visora/db/testing";
import { createMemoryStorage } from "@visora/storage/memory";
import type { ModelMessage } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import sharp from "sharp";

import { createAgent, createBrandKitRun } from "../src/index";

let database: Awaited<ReturnType<typeof createTestDatabase>>;
let db: Database;
beforeAll(async () => {
  database = await createTestDatabase();
  db = database.db;
});
afterAll(() => database.drop());

type Turn = Awaited<ReturnType<MockLanguageModelV4["doGenerate"]>>;

const usage: Turn["usage"] = {
  inputTokens: { total: 9_000, noCache: 1_000, cacheRead: 6_000, cacheWrite: 2_000 },
  outputTokens: { total: 50, text: 50, reasoning: 0 },
};
let calls = 0;
const uses = (...tools: [name: string, input?: object][]): Turn => ({
  content: tools.map(([toolName, input = {}]) => ({
    type: "tool-call",
    toolCallId: `call-${++calls}`,
    toolName,
    input: JSON.stringify(input),
  })),
  finishReason: { unified: "tool-calls", raw: undefined },
  usage,
  warnings: [],
});
const says = (text: string): Turn => ({
  content: [{ type: "text", text }],
  finishReason: { unified: "stop", raw: undefined },
  usage,
  warnings: [],
});

/** A model that plays `script`, one entry per call. */
function scripted(...script: Turn[]) {
  let next = 0;
  return new MockLanguageModelV4({
    doGenerate: async () => {
      const turn = script[next++];
      if (!turn) throw new Error("The model was called more often than the script allows");
      return turn;
    },
  });
}

const BROWN = "#2B1B12";
const ORANGE = "#E8833A";

const flat = (background: string, width = 1500, height = 1200) =>
  sharp({ create: { width, height, channels: 3, background } })
    .png()
    .toBuffer();
/** Two bars with a gap, because one solid block counts as a logo with its own background. */
function transparentLogo() {
  const bar = { create: { width: 200, height: 40, channels: 4 as const, background: BROWN } };
  return sharp({ create: { width: 400, height: 400, channels: 4, background: "#00000000" } })
    .composite([
      { input: bar, left: 100, top: 100 },
      { input: bar, left: 100, top: 220 },
    ])
    .png()
    .toBuffer();
}

const proposal = {
  palette: {
    mainBackground: { hex: BROWN, name: "Cokelat Kopi" },
    secondaryBackground: { hex: "#6B4226", name: "Kopi Susu" },
    accent: { hex: ORANGE, name: "Senja" },
    headingOnDark: { hex: "#F5E6CC", name: "Krem" },
    lightBackground: { hex: "#FFF8EE", name: "Susu" },
  },
  fonts: { heading: "fraunces", body: null },
  tone: { tone: "Hangat, santai", address: "kamu", emoji: "Jarang", avoid: ["Bahasa kaku"] },
};
const wholeRun = () => [
  uses(["prepare_logo"], ["extract_palette"]),
  uses(["propose_brand_kit", proposal]),
  uses(["request_approval"]),
];

/** A seller with a logo and three past posts, and a queued run. */
async function newRun(logo?: Buffer) {
  const storage = createMemoryStorage();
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

  const add = async (kind: "logo" | "past_post", bytes: Buffer) => {
    const storageKey = `brands/${brandId}/${kind}/${crypto.randomUUID()}.png`;
    await storage.write(storageKey, bytes, "image/png");
    const [file] = await db
      .insert(media)
      .values({ brandId, kind, storageKey, mime: "image/png", width: 1, height: 1, sizeBytes: 1 })
      .returning();
    return file!.id;
  };
  const logoId = await add("logo", logo ?? (await transparentLogo()));
  for (const color of [BROWN, BROWN, ORANGE]) await add("past_post", await flat(color));

  return { brandId, logoId, storage, runId: await queueRun(brandId) };
}

async function queueRun(brandId: string) {
  const [run] = await db.insert(agentRun).values({ brandId, kind: "brand_kit" }).returning();
  return run!.id;
}

type Seller = Awaited<ReturnType<typeof newRun>>;

async function work({ storage, runId }: Pick<Seller, "storage" | "runId">, ...script: Turn[]) {
  const model = scripted(...script);
  const lines: string[] = [];
  await createAgent({
    db,
    model,
    definitions: { brand_kit: createBrandKitRun({ storage }) },
    log: { info: (line) => lines.push(line), error: (line) => lines.push(line) },
  }).continueRun(runId, new AbortController().signal);

  const run = await db.query.agentRun.findFirst({
    where: { id: runId },
    with: { steps: { orderBy: { seq: "asc" } }, approvals: true },
  });
  return { model, lines, run: run! };
}

const kitsOf = (brandId: string) =>
  db.query.brandKit.findMany({ where: { brandId }, orderBy: { version: "asc" } });

test("a run reads the files, saves a proposal and waits for the approval", async () => {
  const seller = await newRun();
  const { run } = await work(seller, ...wholeRun());

  expect(run).toMatchObject({ status: "waiting_approval", error: null });
  expect(run.steps.map(({ tool, status }) => `${tool} ${status}`)).toEqual([
    "prepare_logo ok",
    "extract_palette ok",
    "propose_brand_kit ok",
    "request_approval ok",
  ]);
  const [kit, ...others] = await kitsOf(seller.brandId);
  expect(others).toEqual([]);
  expect(kit).toMatchObject({
    version: 1,
    status: "proposed",
    source: "agent",
    fonts: proposal.fonts,
    tone: proposal.tone,
    logoOnLightMediaId: seller.logoId,
  });
  // Measured colours carry their share, whatever the model says; the others have none.
  expect(kit!.palette.mainBackground.share).toBeGreaterThan(50);
  expect(kit!.palette.accent.share).toBe(25);
  expect(kit!.palette.lightBackground.share).toBeNull();
  expect(run.approvals).toMatchObject([{ kind: "brand_kit", brandKitId: kit!.id }]);

  const variant = await db.query.media.findFirst({ where: { id: kit!.logoOnDarkMediaId! } });
  expect(variant).toMatchObject({ kind: "logo_variant", brandId: seller.brandId });
  expect(seller.storage.files.has(variant!.storageKey)).toBe(true);
});

test("the images are sent small, and are the same when the run continues", async () => {
  const seller = await newRun();
  const { model, run } = await work(seller, ...wholeRun());

  const [message] = run.messages as ModelMessage[];
  const parts = message!.content as { type: string; data?: unknown }[];
  const images = parts.filter((part) => part.type === "file");
  expect(images).toHaveLength(4);
  for (const { data } of images) {
    const { width, height, format } = await sharp(Buffer.from(data as string, "base64")).metadata();
    expect(Math.max(width, height)).toBeLessThanOrEqual(1024);
    expect(format).toBe("jpeg");
  }
  const sent = model.doGenerateCalls.map(({ prompt }) =>
    JSON.stringify(prompt.find(({ role }) => role === "user")),
  );
  expect(new Set(sent).size).toBe(1);
});

test("after the approval the run ends without another model call", async () => {
  const seller = await newRun();
  await work(seller, ...wholeRun());
  await db
    .update(approval)
    .set({ decision: "approved", decidedAt: new Date() })
    .where(eq(approval.agentRunId, seller.runId));
  await db.update(agentRun).set({ status: "queued" }).where(eq(agentRun.id, seller.runId));

  const { model, run } = await work(seller);

  expect(run).toMatchObject({ status: "done", error: null });
  expect(model.doGenerateCalls).toHaveLength(0);
});

test("a proposal that breaks the rules goes back to the model and is not saved", async () => {
  const seller = await newRun();
  const { accent: _, ...fourColors } = proposal.palette;
  const { model, run } = await work(
    seller,
    uses(["propose_brand_kit", proposal]),
    uses(["prepare_logo"], ["extract_palette"]),
    uses(["propose_brand_kit", { ...proposal, palette: fourColors }]),
    uses(["propose_brand_kit", { ...proposal, fonts: { heading: "comic-sans", body: null } }]),
    uses(["request_approval"]),
    says("Selesai"),
  );

  expect(run.steps.map(({ tool, status }) => `${tool} ${status}`)).toEqual([
    "propose_brand_kit error",
    "prepare_logo ok",
    "extract_palette ok",
    "propose_brand_kit error",
    "propose_brand_kit error",
    "request_approval error",
  ]);
  const lastPrompt = JSON.stringify(model.doGenerateCalls.at(-1)!.prompt);
  for (const reason of ["first", "accent", "heading", "Call propose_brand_kit first"]) {
    expect(lastPrompt).toContain(reason);
  }
  expect(await kitsOf(seller.brandId)).toEqual([]);
  // It stopped with nothing to approve.
  expect(run).toMatchObject({ status: "failed", error: "unexpected" });
});

test("headings that are hard to read on the main background go back to the model", async () => {
  const seller = await newRun();
  const pink = { hex: "#D6336C", name: "Pink" };
  const { model } = await work(
    seller,
    uses(["prepare_logo"], ["extract_palette"]),
    uses([
      "propose_brand_kit",
      { ...proposal, palette: { ...proposal.palette, mainBackground: pink } },
    ]),
    uses(["propose_brand_kit", proposal]),
    uses(["request_approval"]),
  );

  expect(JSON.stringify(model.doGenerateCalls[2]!.prompt)).toContain("must be at least 4.5:1");
  const kits = await kitsOf(seller.brandId);
  expect(kits.map(({ palette }) => palette.mainBackground.hex)).toEqual([BROWN]);
});

test("a logo without transparency leaves the other version to the seller", async () => {
  const seller = await newRun(await flat("#FFFFFF"));
  await work(seller, ...wholeRun());

  const [kit] = await kitsOf(seller.brandId);
  expect(kit).toMatchObject({ logoOnLightMediaId: seller.logoId, logoOnDarkMediaId: null });
});

test("reading again makes the next version, knows the rejected one and reuses the logo", async () => {
  const seller = await newRun();
  await work(seller, ...wholeRun());
  const [first] = await kitsOf(seller.brandId);
  await db.update(brandKit).set({ status: "rejected" }).where(eq(brandKit.id, first!.id));
  await db.update(agentRun).set({ status: "done" }).where(eq(agentRun.id, seller.runId));

  const again = { ...seller, runId: await queueRun(seller.brandId) };
  const { model } = await work(again, ...wholeRun());

  const [, second] = await kitsOf(seller.brandId);
  expect(second).toMatchObject({
    version: 2,
    status: "proposed",
    logoOnDarkMediaId: first!.logoOnDarkMediaId,
  });
  expect(JSON.stringify(model.doGenerateCalls[0]!.prompt)).toContain("asked for a new one");
});

test("a run that was ended in the meantime saves no proposal", async () => {
  const seller = await newRun();
  const run = createBrandKitRun({ storage: seller.storage });
  const { propose_brand_kit, prepare_logo, extract_palette } = run.tools;
  const model = scripted(
    uses(["prepare_logo"], ["extract_palette"]),
    uses(["propose_brand_kit", proposal]),
  );
  await createAgent({
    db,
    model,
    definitions: {
      brand_kit: {
        ...run,
        tools: {
          prepare_logo,
          extract_palette,
          propose_brand_kit: {
            ...propose_brand_kit!,
            async execute(input, context) {
              await db
                .update(agentRun)
                .set({ status: "done" })
                .where(eq(agentRun.id, seller.runId));
              return propose_brand_kit!.execute(input, context);
            },
          },
        },
      },
    },
    log: { info() {}, error() {} },
  }).continueRun(seller.runId, new AbortController().signal);

  expect(await kitsOf(seller.brandId)).toEqual([]);
});

test("the log has the tokens of every turn, by price", async () => {
  const { lines } = await work(await newRun(), ...wholeRun());
  const turns = lines.filter((line) => line.includes("tokens in 9000"));
  expect(turns).toHaveLength(3);
  expect(turns[0]).toContain("cache read 6000, cache write 2000), out 50");
});
