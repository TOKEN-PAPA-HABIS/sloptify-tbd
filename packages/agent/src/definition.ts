import type { Database } from "@visora/db";
import type { agentRunErrors, agentRunKinds, agentTools } from "@visora/db/values/agent";
import type { JSONValue, ModelMessage } from "ai";
import type { z } from "zod";

export type AgentRunKind = (typeof agentRunKinds)[number];
export type AgentRunError = (typeof agentRunErrors)[number];
export type AgentToolName = (typeof agentTools)[number];

export type RunContext = {
  db: Database;
  run: { id: string; brandId: string; campaignId: string | null; assetId: string | null };
  /** Aborts when the worker stops or the job takes too long. Pass it to slow work. */
  signal: AbortSignal;
  /**
   * Ends the run as failed once this turn is saved. For a reason the user can act on; throw from a
   * tool for a mistake the model can correct.
   */
  fail(error: AgentRunError): void;
};

export type AgentTool<Input = unknown> = {
  description: string;
  inputSchema: z.ZodType<Input>;
  /**
   * The result goes to the model and is stored on the **Agent step**. A thrown error goes to the
   * model too, as text, so it can correct itself. A crash repeats the turn, so running a tool twice
   * has to give the same outcome as running it once.
   */
  execute(input: Input, context: RunContext): Promise<JSONValue>;
};

/** Keeps the input type of `execute` tied to `inputSchema`. */
export const defineTool = <Input>(tool: AgentTool<Input>) => tool as AgentTool;

/** What the user decides on; the columns of `approval` that depend on its kind. */
export type ApprovalSubject =
  | { kind: "brand_kit"; brandKitId: string }
  | { kind: "plan"; campaignId: string }
  | { kind: "asset"; assetVersionId: string };

/** What the agent does in one kind of **Agent run**. */
export type RunDefinition = {
  /** Keep it constant. Facts about the brand belong in `firstMessages`, which is stored. */
  instructions: string;
  /** Model calls allowed in the whole run. */
  maxTurns: number;
  firstMessages(context: RunContext): Promise<ModelMessage[]>;
  tools: Partial<Record<Exclude<AgentToolName, "request_approval">, AgentTool>>;
  approval: {
    /** Tells the model when to call `request_approval`. */
    description: string;
    /** Finds what the user should decide on. Throw when nothing is ready; the model is told why. */
    subject(context: RunContext): Promise<ApprovalSubject>;
    /** What the model should know after a rejection, besides the decision and the note. */
    whenRejected?(context: RunContext): Promise<Record<string, JSONValue>>;
    /**
     * True when nothing is left to do once the user approves: the run then ends without another
     * model call. Ending without ever asking for the **Approval** makes such a run fail.
     */
    endsRun?: boolean;
  };
};
