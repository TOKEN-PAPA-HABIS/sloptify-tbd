import type { Database } from "@visora/db";
import { agentRun, agentStep, approval } from "@visora/db/schema/agent";
import { user } from "@visora/db/schema/auth";
import { brand, brandKit } from "@visora/db/schema/brand";
import { createTestDatabase } from "@visora/db/testing";
import { APICallError, type ModelMessage } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { type RunDefinition, createAgent, defineTool } from "../src/index";

let database: Awaited<ReturnType<typeof createTestDatabase>>;
let db: Database;
beforeAll(async () => {
  database = await createTestDatabase();
  db = database.db;
});
afterAll(() => database.drop());

type Turn = Awaited<ReturnType<MockLanguageModelV4["doGenerate"]>>;

const usage: Turn["usage"] = {
  inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 5, text: 5, reasoning: 0 },
};
const says = (text: string, finish: Turn["finishReason"]["unified"] = "stop"): Turn => ({
  content: [{ type: "text", text }],
  finishReason: { unified: finish, raw: undefined },
  usage,
  warnings: [],
});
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
const refuses = (statusCode: number, message = "refused") =>
  new APICallError({
    message,
    statusCode,
    url: "https://example.com",
    requestBodyValues: {},
    isRetryable: false,
  });

/** A model that plays `script`, one entry per call. */
function scripted(...script: (Turn | Error)[]) {
  let next = 0;
  return new MockLanguageModelV4({
    doGenerate: async () => {
      const turn = script[next++];
      if (!turn) throw new Error("The model was called more often than the script allows");
      if (turn instanceof Error) throw turn;
      return turn;
    },
  });
}

/** A small brand kit run: it paints a logo, proposes a kit and asks for its Approval. */
const definition: RunDefinition = {
  instructions: "Propose a brand kit.",
  maxTurns: 6,
  firstMessages: async () => [{ role: "user", content: "Kopi Senja, Bogor" }],
  tools: {
    prepare_logo: defineTool({
      description: "Prepare the logo",
      inputSchema: z.object({}),
      execute: async () => ({ ready: true }),
    }),
    propose_brand_kit: defineTool({
      description: "Save the proposal",
      inputSchema: z.object({ tone: z.string() }),
      execute: async ({ tone }, { db, run }) => {
        const color = { hex: "#2B1B12", name: "Espresso", share: null };
        const values: typeof brandKit.$inferInsert = {
          brandId: run.brandId,
          version: 1,
          source: "agent",
          palette: {
            mainBackground: color,
            secondaryBackground: color,
            accent: color,
            headingOnDark: color,
            lightBackground: color,
          },
          fonts: { heading: "fraunces", body: "inter" },
          tone: { tone, address: "kamu", emoji: "jarang", avoid: [] },
        };
        await db
          .insert(brandKit)
          .values(values)
          .onConflictDoUpdate({ target: [brandKit.brandId, brandKit.version], set: values });
        return { version: 1 };
      },
    }),
  },
  approval: {
    description: "Ask the seller to approve the proposal",
    subject: async ({ db, run }) => {
      const kit = await db.query.brandKit.findFirst({ where: { brandId: run.brandId } });
      if (!kit) throw new Error("Propose a brand kit first");
      return { kind: "brand_kit", brandKitId: kit.id };
    },
  },
};

const agentWith = (model: MockLanguageModelV4, changes: Partial<RunDefinition> = {}) =>
  createAgent({
    db,
    model,
    definitions: { brand_kit: { ...definition, ...changes } },
    log: { info() {}, error() {} },
  });
const notStopped = () => new AbortController().signal;

async function newRun() {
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
  const [run] = await db
    .insert(agentRun)
    .values({ brandId: seller!.id, kind: "brand_kit" })
    .returning();
  return run!.id;
}

async function readRun(runId: string) {
  const run = await db.query.agentRun.findFirst({
    where: { id: runId },
    with: { steps: { orderBy: { seq: "asc" } }, approvals: true },
  });
  return {
    status: run!.status,
    error: run!.error,
    messages: run!.messages as ModelMessage[],
    steps: run!.steps.map(({ tool, status }) => `${tool} ${status}`),
    approvals: run!.approvals,
  };
}

/** What `approval.decide` in packages/api leaves behind for the worker. */
async function decide(runId: string, decision: "approved" | "rejected", note?: string) {
  await db
    .update(approval)
    .set({ decision, note, decidedAt: new Date() })
    .where(eq(approval.agentRunId, runId));
  await db.update(agentRun).set({ status: "queued" }).where(eq(agentRun.id, runId));
}

test("the run stops at the approval and a different worker continues it", async () => {
  const runId = await newRun();
  const first = scripted(
    uses(["prepare_logo"]),
    uses(["propose_brand_kit", { tone: "Hangat" }]),
    uses(["request_approval"]),
  );
  await agentWith(first).continueRun(runId, notStopped());

  const waiting = await readRun(runId);
  expect(waiting).toMatchObject({
    status: "waiting_approval",
    steps: ["prepare_logo ok", "propose_brand_kit ok", "request_approval ok"],
    approvals: [{ kind: "brand_kit", decision: "pending" }],
  });

  await decide(runId, "rejected", "Terlalu gelap");
  const second = scripted(says("Selesai"));
  await agentWith(second).continueRun(runId, notStopped());

  expect(await readRun(runId)).toMatchObject({ status: "done", error: null });
  // The model gets its whole history back, ending with the decision.
  const prompt = second.doGenerateCalls[0]!.prompt;
  expect(JSON.stringify(prompt)).toContain("Kopi Senja, Bogor");
  expect(prompt.at(-1)).toMatchObject({
    role: "tool",
    content: [
      {
        toolName: "request_approval",
        output: { type: "json", value: { decision: "rejected", note: "Terlalu gelap" } },
      },
    ],
  });
});

test("an image given as bytes is the same after the run continues", async () => {
  const image = { type: "file" as const, mediaType: "image/png", data: Buffer.from("png") };
  const firstMessages = async () => [{ role: "user" as const, content: [image] }];
  const runId = await newRun();
  const first = scripted(
    uses(["propose_brand_kit", { tone: "Hangat" }]),
    uses(["request_approval"]),
  );
  await agentWith(first, { firstMessages }).continueRun(runId, notStopped());
  await decide(runId, "rejected");
  const second = scripted(says("Selesai"));
  await agentWith(second, { firstMessages }).continueRun(runId, notStopped());

  const sent = [first, second].map((model) => model.doGenerateCalls[0]!.prompt.at(1));
  expect(sent[1]).toEqual(sent[0]);
  expect(JSON.stringify(sent[0])).toContain(image.data.toString("base64"));
});

test("while the approval is undecided, an extra job does not call the model", async () => {
  const runId = await newRun();
  await agentWith(
    scripted(uses(["propose_brand_kit", { tone: "Hangat" }]), uses(["request_approval"])),
  ).continueRun(runId, notStopped());

  for (const status of ["waiting_approval", "queued"] as const) {
    await db.update(agentRun).set({ status }).where(eq(agentRun.id, runId));
    await agentWith(scripted()).continueRun(runId, notStopped());
    expect(await readRun(runId)).toMatchObject({ status: "waiting_approval", error: null });
  }
});

test("a worker stopped in the middle of a turn loses nothing and duplicates nothing", async () => {
  const runId = await newRun();
  const stop = new AbortController();
  const { propose_brand_kit } = definition.tools;
  const stoppedAfterSaving = agentWith(
    scripted(uses(["prepare_logo"]), uses(["propose_brand_kit", { tone: "Hangat" }])),
    {
      tools: {
        ...definition.tools,
        propose_brand_kit: {
          ...propose_brand_kit!,
          execute: async (input, context) => {
            const output = await propose_brand_kit!.execute(input, context);
            stop.abort(new Error("worker stopped"));
            return output;
          },
        },
      },
    },
  );
  await expect(stoppedAfterSaving.continueRun(runId, stop.signal)).rejects.toThrow(
    "worker stopped",
  );
  expect(await readRun(runId)).toMatchObject({ status: "running", error: null });

  const next = scripted(
    uses(["propose_brand_kit", { tone: "Hangat" }]),
    uses(["request_approval"]),
  );
  await agentWith(next).continueRun(runId, notStopped());

  const run = await readRun(runId);
  expect(run).toMatchObject({
    status: "waiting_approval",
    steps: ["prepare_logo ok", "propose_brand_kit ok", "request_approval ok"],
  });
  expect(run.approvals).toHaveLength(1);
  // The saved first turn is not asked again.
  expect(JSON.stringify(next.doGenerateCalls[0]!.prompt)).toContain("prepare_logo");
});

test.each([
  ["billing", refuses(402)],
  ["the rate limit or monthly cap", refuses(429)],
  [
    "our own spend limit",
    refuses(400, "You have reached your specified workspace API usage limits."),
  ],
  ["an empty balance", refuses(400, "Your credit balance is too low to access the Anthropic API.")],
])("a refusal for %s pauses the run, and it resumes where it stopped", async (_, refusal) => {
  const runId = await newRun();
  await agentWith(scripted(uses(["prepare_logo"]), refusal)).continueRun(runId, notStopped());
  expect(await readRun(runId)).toMatchObject({
    status: "paused",
    error: "provider_quota",
    steps: ["prepare_logo ok"],
  });

  await db.update(agentRun).set({ status: "queued" }).where(eq(agentRun.id, runId));
  await agentWith(scripted(says("Selesai"))).continueRun(runId, notStopped());
  expect(await readRun(runId)).toMatchObject({
    status: "done",
    error: null,
    steps: ["prepare_logo ok"],
  });
});

test("a tool refused for quota pauses the run, and its turn runs again on resume", async () => {
  const runId = await newRun();
  let refused = true;
  const tools: RunDefinition["tools"] = {
    ...definition.tools,
    prepare_logo: defineTool({
      description: "Prepare the logo",
      inputSchema: z.object({}),
      execute: async () => {
        if (refused) throw refuses(429, "The free daily allowance is used up");
        return { ready: true };
      },
    }),
  };
  const model = scripted(
    uses(["propose_brand_kit", { tone: "Hangat" }]),
    uses(["prepare_logo"]),
    uses(["prepare_logo"]),
    says("Selesai"),
  );
  await agentWith(model, { tools }).continueRun(runId, notStopped());
  expect(await readRun(runId)).toMatchObject({
    status: "paused",
    error: "provider_quota",
    steps: ["propose_brand_kit ok", "prepare_logo error"],
  });

  refused = false;
  await db.update(agentRun).set({ status: "queued" }).where(eq(agentRun.id, runId));
  await agentWith(model, { tools }).continueRun(runId, notStopped());
  expect(await readRun(runId)).toMatchObject({
    status: "done",
    error: null,
    steps: ["propose_brand_kit ok", "prepare_logo ok"],
  });
});

test.each([
  ["another provider error", refuses(400, "messages: invalid")],
  ["an answer that was cut off", says("Ini usul", "length")],
  ["an answer the provider withheld", says("", "content-filter")],
])("%s makes the run failed", async (_, turn) => {
  const runId = await newRun();
  await agentWith(scripted(turn)).continueRun(runId, notStopped());
  expect(await readRun(runId)).toMatchObject({ status: "failed", error: "unexpected" });
});

test("the turn limit covers the whole run, also across an approval", async () => {
  const runId = await newRun();
  await agentWith(
    scripted(uses(["propose_brand_kit", { tone: "Hangat" }]), uses(["request_approval"])),
    { maxTurns: 3 },
  ).continueRun(runId, notStopped());
  await decide(runId, "approved");

  await agentWith(scripted(uses(["prepare_logo"])), { maxTurns: 3 }).continueRun(
    runId,
    notStopped(),
  );
  expect(await readRun(runId)).toMatchObject({ status: "failed", error: "turn_limit" });
});

test("the model hears about its mistakes and can correct them", async () => {
  const runId = await newRun();
  const model = scripted(
    uses(["request_approval"]),
    uses(["propose_brand_kit", { tone: 5 }], ["prepare_logo"]),
    uses(["propose_brand_kit", { tone: "Hangat" }]),
    uses(["request_approval"]),
  );
  await agentWith(model).continueRun(runId, notStopped());

  expect(await readRun(runId)).toMatchObject({
    status: "waiting_approval",
    steps: [
      "request_approval error",
      "prepare_logo ok",
      "propose_brand_kit error",
      "propose_brand_kit ok",
      "request_approval ok",
    ],
    approvals: [{ decision: "pending" }],
  });
  expect(JSON.stringify(model.doGenerateCalls[1]!.prompt)).toContain("Propose a brand kit first");
  expect(JSON.stringify(model.doGenerateCalls[2]!.prompt)).toContain("tone");
});

test("an approval is not asked for in a turn where another call failed", async () => {
  const runId = await newRun();
  const model = scripted(
    uses(["propose_brand_kit", { tone: "Hangat" }]),
    uses(["propose_brand_kit", { tone: 5 }], ["request_approval"]),
    uses(["propose_brand_kit", { tone: "Santai" }], ["request_approval"]),
  );
  await agentWith(model).continueRun(runId, notStopped());

  expect(await readRun(runId)).toMatchObject({
    status: "waiting_approval",
    approvals: [{ decision: "pending" }],
  });
  expect(JSON.stringify(model.doGenerateCalls[2]!.prompt)).toContain("Another call in this turn");
});

test("a tool can end the run with a reason for the user", async () => {
  const runId = await newRun();
  const prepare_logo = defineTool({
    description: "Give up",
    inputSchema: z.object({}),
    execute: async (_, context) => {
      context.fail("goal_declined");
      return {};
    },
  });
  const model = scripted(uses(["prepare_logo"], ["request_approval"]));
  await agentWith(model, { tools: { prepare_logo } }).continueRun(runId, notStopped());

  expect(await readRun(runId)).toMatchObject({
    status: "failed",
    error: "goal_declined",
    steps: ["prepare_logo ok", "request_approval error"],
    approvals: [],
  });
});

test("what the model is told after a rejection stays the same when its turn runs again", async () => {
  const runId = await newRun();
  let version = 1;
  const approval = { ...definition.approval, whenRejected: async () => ({ version: version++ }) };
  await agentWith(
    scripted(uses(["propose_brand_kit", { tone: "Hangat" }]), uses(["request_approval"])),
    { approval },
  ).continueRun(runId, notStopped());
  await decide(runId, "rejected", "Terlalu gelap");

  const stop = new AbortController();
  const stopped = new MockLanguageModelV4({
    doGenerate: async () => {
      stop.abort();
      return says("Terlambat");
    },
  });
  await expect(agentWith(stopped, { approval }).continueRun(runId, stop.signal)).rejects.toThrow();
  const second = scripted(says("Selesai"));
  await agentWith(second, { approval }).continueRun(runId, notStopped());

  expect(second.doGenerateCalls[0]!.prompt.at(-1)).toMatchObject({
    content: [{ output: { value: { decision: "rejected", note: "Terlalu gelap", version: 1 } } }],
  });
});

test("a run cancelled while the model answers stays cancelled", async () => {
  const runId = await newRun();
  const model = new MockLanguageModelV4({
    doGenerate: async () => {
      await db.update(agentRun).set({ status: "done" }).where(eq(agentRun.id, runId));
      return says("Terlambat");
    },
  });
  await agentWith(model).continueRun(runId, notStopped());
  const { status, messages } = await readRun(runId);
  expect(status).toBe("done");
  expect(messages.map(({ role }) => role)).toEqual(["user"]);
});

test("a lost step write is not hidden from the queue", async () => {
  const runId = await newRun();
  const model = new MockLanguageModelV4({
    doGenerate: async () => {
      // The next step takes the same number, so writing it fails.
      await db
        .insert(agentStep)
        .values({ runId, seq: 1, toolCallId: "other", tool: "prepare_logo" });
      return uses(["prepare_logo"]);
    },
  });
  await expect(agentWith(model).continueRun(runId, notStopped())).rejects.toThrow();
  const { status, messages } = await readRun(runId);
  expect(status).toBe("running");
  expect(messages.map(({ role }) => role)).toEqual(["user"]);
});

test("a run whose job was given up is failed, unless it already ended", async () => {
  const [stuck, finished] = [await newRun(), await newRun()];
  await db.update(agentRun).set({ status: "done" }).where(eq(agentRun.id, finished));
  const agent = agentWith(scripted());

  await agent.giveUp(stuck);
  await agent.giveUp(finished);

  expect(await readRun(stuck)).toMatchObject({ status: "failed", error: "unexpected" });
  expect(await readRun(finished)).toMatchObject({ status: "done", error: null });
});
