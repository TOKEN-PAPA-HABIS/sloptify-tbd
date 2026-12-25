import type { Database } from "@visora/db";
import { agentRun, agentStep, approval } from "@visora/db/schema/agent";
import { type LanguageModel, type ModelMessage, type ToolSet, generateText, tool } from "ai";
import { and, eq, inArray, max, notInArray } from "drizzle-orm";
import { z } from "zod";

import type {
  AgentRunError,
  AgentRunKind,
  AgentToolName,
  ApprovalSubject,
  RunContext,
  RunDefinition,
} from "./definition";
import { answer, asStored, countTurns, openToolCalls, toolCalls } from "./history";
import { providerOptions } from "./model";
import { describeError, isQuotaError } from "./provider-error";
import type { Transaction } from "./run-state";

export { createBackgrounds } from "./background";
export { createBrandKitRun } from "./brand-kit";
export { campaignRun } from "./campaign";
export { createCutouts } from "./cutout";
export * from "./definition";
export { type ImageConfig, createImageProvider } from "./image-provider";
export { type ModelConfig, createModels } from "./model";
export { createPhotoCheck } from "./photo-check";

const MAX_OUTPUT_TOKENS = 16_000;

type AgentDeps = {
  db: Database;
  model: LanguageModel;
  definitions: Partial<Record<AgentRunKind, RunDefinition>>;
  log?: Pick<Console, "info" | "error">;
};

export function createAgent({ db, model, definitions, log = console }: AgentDeps) {
  /** Ends the job's hold on the run, unless something else already changed the run's status. */
  async function stopRun(
    runId: string,
    change: { status: "paused" | "failed"; error: AgentRunError } | { status: "waiting_approval" },
  ) {
    await db
      .update(agentRun)
      .set(change)
      .where(and(eq(agentRun.id, runId), inArray(agentRun.status, ["queued", "running"])));
  }

  /**
   * Runs the agent until the run ends, pauses or waits for an **Approval**. All state is in the
   * database, so a new job can always take over from the last saved turn.
   *
   * It throws only for problems outside the agent, such as a lost database connection or `signal`
   * aborting. The queue then retries, which repeats the turn that was not saved.
   */
  async function continueRun(runId: string, signal: AbortSignal) {
    const [run] = await db
      .update(agentRun)
      .set({ status: "running", error: null })
      .where(and(eq(agentRun.id, runId), inArray(agentRun.status, ["queued", "running"])))
      .returning();
    if (!run) return; // Already ended, or the brand was deleted.

    const definition = definitions[run.kind];
    if (!definition) {
      log.error(`[agent] run ${runId}: "${run.kind}" runs are not built yet`);
      return stopRun(runId, { status: "failed", error: "unexpected" });
    }

    let failure: AgentRunError | undefined;
    const context: RunContext = { db, run, signal, fail: (error) => void (failure = error) };
    const history = run.messages as ModelMessage[];
    let messages = history;
    if (messages.length === 0) messages = asStored(await definition.firstMessages(context));

    const waiting = openToolCalls(messages);
    if (waiting.length > 0) {
      const decided = await latestApproval(runId);
      if (!decided || decided.decision === "pending") {
        return stopRun(runId, { status: "waiting_approval" });
      }
      const { decision, note, quickReasons } = decided;
      const facts = decision === "rejected" && (await definition.approval.whenRejected?.(context));
      const value = { decision, note, quickReasons, ...facts };
      messages = [...messages, answer(waiting, { type: "json", value })];

      if (decision === "approved" && definition.approval.endsRun) {
        await db
          .update(agentRun)
          .set({ messages, status: "done" })
          .where(and(eq(agentRun.id, runId), eq(agentRun.status, "running")));
        return;
      }
    }

    // Saved before the model answers: these messages describe the database as it is now, and a tool
    // may change that in a turn that has to run again.
    if (messages !== history) {
      const saved = await db
        .update(agentRun)
        .set({ messages })
        .where(and(eq(agentRun.id, runId), eq(agentRun.status, "running")))
        .returning({ id: agentRun.id });
      if (saved.length === 0) return;
    }

    const steps = await openStepLog(db, runId, messages);

    while (true) {
      signal.throwIfAborted();
      if (countTurns(messages) >= definition.maxTurns) {
        return stopRun(runId, { status: "failed", error: "turn_limit" });
      }

      let turn;
      try {
        turn = await generateText({
          model,
          providerOptions,
          instructions: definition.instructions,
          messages,
          tools: sdkTools(definition, context, steps),
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          maxRetries: 3,
          abortSignal: signal,
        });
        steps.throwIfRefused();
      } catch (error) {
        signal.throwIfAborted();
        log.error(`[agent] run ${runId}: a provider call failed: ${describeError(error)}`);
        return stopRun(
          runId,
          isQuotaError(error)
            ? { status: "paused", error: "provider_quota" }
            : { status: "failed", error: "unexpected" },
        );
      }
      signal.throwIfAborted();
      steps.throwIfBroken();

      const { finishReason, usage } = turn;
      log.info(
        `[agent] run ${runId}: turn ${countTurns(messages) + 1} ${finishReason}, tokens in ${usage.inputTokens} (cache read ${usage.inputTokenDetails.cacheReadTokens ?? 0}, cache write ${usage.inputTokenDetails.cacheWriteTokens ?? 0}), out ${usage.outputTokens}`,
      );
      // Cut off or refused: its tools did not run, so the turn cannot be continued.
      if (finishReason !== "stop" && finishReason !== "tool-calls") {
        log.error(`[agent] run ${runId}: the model stopped with "${finishReason}"`);
        return stopRun(runId, { status: "failed", error: "unexpected" });
      }

      messages = [...messages, ...turn.responseMessages];
      // The SDK answered every other call, so what is still open asked for an Approval.
      const asked = openToolCalls(messages);
      let subject: ApprovalSubject | undefined;
      let problem: string | undefined;
      if (asked.length > 0) {
        try {
          if (failure) throw new Error("This run has ended");
          if (turn.content.some((part) => part.type === "tool-error")) {
            throw new Error("Another call in this turn failed. Correct it first, then ask again");
          }
          subject = await definition.approval.subject(context);
        } catch (error) {
          signal.throwIfAborted();
          problem = describeError(error);
          messages = [...messages, answer(asked, { type: "error-text", value: problem })];
        }
      }
      const stopped = turn.toolCalls.length === 0;
      // Nobody approved anything, so there is no result to call done.
      const gaveUp = stopped && definition.approval.endsRun;
      if (gaveUp) log.error(`[agent] run ${runId}: the model stopped before the approval`);
      if (gaveUp) failure ??= "unexpected";
      const status = failure
        ? "failed"
        : subject
          ? "waiting_approval"
          : stopped
            ? "done"
            : "running";

      // One transaction: the history, its last steps and the Approval appear together or not at all.
      const saved = await db.transaction(async (tx) => {
        const rows = await tx
          .update(agentRun)
          .set({ messages, status, error: failure ?? null })
          .where(and(eq(agentRun.id, runId), eq(agentRun.status, "running")))
          .returning({ id: agentRun.id });
        if (rows.length === 0) return false;

        for (const call of turn.toolCalls) {
          if (call.invalid && call.toolName in definition.tools) {
            await steps.add(tx, call, describeError(call.error));
          }
        }
        for (const call of asked) await steps.add(tx, { ...call, input: {} }, problem);
        if (subject) await tx.insert(approval).values({ ...subject, agentRunId: runId });
        return true;
      });
      if (!saved || status !== "running") return;
    }
  }

  function latestApproval(runId: string) {
    return db.query.approval.findFirst({
      where: { agentRunId: runId },
      orderBy: { createdAt: "desc" },
    });
  }

  return {
    continueRun,
    /** For a run whose job kept failing: without this it would look busy forever. */
    giveUp: (runId: string) => stopRun(runId, { status: "failed", error: "unexpected" }),
  };
}

function sdkTools(definition: RunDefinition, context: RunContext, steps: StepLog): ToolSet {
  const tools: ToolSet = {
    // No `execute`: the SDK leaves the call open, and the user's decision becomes its result.
    request_approval: tool({
      description: definition.approval.description,
      inputSchema: z.object({}),
    }),
  };
  for (const [name, { description, inputSchema, execute }] of Object.entries(definition.tools)) {
    tools[name] = tool({
      description,
      inputSchema,
      execute: (input, { toolCallId }) =>
        steps.record({ toolCallId, toolName: name, input }, () => execute(input, context)),
    });
  }
  return tools;
}

type Call = { toolCallId: string; toolName: string; input: unknown };
type StepLog = Awaited<ReturnType<typeof openStepLog>>;

/** Writes the run's **Agent steps**, one for each tool call. */
async function openStepLog(db: Database, runId: string, messages: ModelMessage[]) {
  // Steps of a turn that was never saved. That turn runs again and records its own.
  const savedCalls = toolCalls(messages).map((call) => call.toolCallId);
  await db
    .delete(agentStep)
    .where(and(eq(agentStep.runId, runId), notInArray(agentStep.toolCallId, savedCalls)));

  const [last] = await db
    .select({ seq: max(agentStep.seq) })
    .from(agentStep)
    .where(eq(agentStep.runId, runId));
  let seq = last?.seq ?? 0;
  let broken: { error: unknown } | undefined;
  let refused: { error: unknown } | undefined;

  const row = ({ toolCallId, toolName, input }: Call) => ({
    runId,
    seq: ++seq,
    toolCallId,
    // Only names from `definition.tools` and `request_approval` get here.
    tool: toolName as AgentToolName,
    input,
  });

  /** The SDK turns every error inside a tool into a tool result, so keep ours to throw later. */
  async function write<T>(query: Promise<T>) {
    try {
      return await query;
    } catch (error) {
      broken ??= { error };
      throw error;
    }
  }

  return {
    /** Records a call that no tool ran for: `request_approval`, or one with invalid input. */
    async add(tx: Transaction, call: Call, error?: string) {
      const result = error
        ? { status: "error" as const, output: { error } }
        : { status: "ok" as const };
      await tx.insert(agentStep).values({ ...row(call), ...result, durationMs: 0 });
    },

    /** Records a call while it runs, so the user sees it happen. */
    async record<T>(call: Call, execute: () => Promise<T>) {
      const startedAt = performance.now();
      const [step] = await write(
        db.insert(agentStep).values(row(call)).returning({ id: agentStep.id }).execute(),
      );
      const finish = (status: "ok" | "error", output: unknown) =>
        write(
          db
            .update(agentStep)
            .set({ status, output, durationMs: Math.round(performance.now() - startedAt) })
            .where(eq(agentStep.id, step!.id))
            .execute(),
        );

      let output: T;
      try {
        output = await execute();
      } catch (error) {
        if (isQuotaError(error)) refused ??= { error };
        await finish("error", { error: describeError(error) });
        throw error;
      }
      await finish("ok", output);
      return output;
    },

    /**
     * A provider refused a tool for quota. The model cannot correct that, so the run pauses. The turn
     * is not saved, and runs again on resume.
     */
    throwIfRefused() {
      if (refused) throw refused.error;
    },

    throwIfBroken() {
      if (broken) throw broken.error;
    },
  };
}
