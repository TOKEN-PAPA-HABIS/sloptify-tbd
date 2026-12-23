import { z } from "zod";

import { agentRunProgressSchema } from "../contracts/agent-run";
import { pickErrors } from "../contracts/errors";
import { protectedProcedure } from "../index";
import * as placeholder from "../placeholder";

const runInputSchema = z.object({ runId: z.uuid() });

/** Placeholder data until #27. */
export const agentRunRouter = {
  /** One run's status and steps. The brand kit page reads them from `brandKit.current` instead. */
  get: protectedProcedure
    .errors(pickErrors("RUN_NOT_FOUND"))
    .input(runInputSchema)
    .output(agentRunProgressSchema)
    .handler(async ({ input, context, errors }) => {
      const current = await placeholder.brandKitState(context);
      const run =
        "run" in current
          ? current.run
          : placeholder.run(current.state === "review" ? "waiting_approval" : "done");
      if (run.id !== input.runId) throw errors.RUN_NOT_FOUND();
      return run;
    }),

  /** Continues a **Paused run** where it stopped. */
  resume: protectedProcedure
    .errors(pickErrors("RUN_NOT_FOUND", "RUN_NOT_PAUSED"))
    .input(runInputSchema)
    .output(agentRunProgressSchema)
    .handler(async ({ context, errors }) => {
      const { state } = await placeholder.brandKitState(context);
      if (state !== "paused") throw errors.RUN_NOT_PAUSED();
      return placeholder.run("queued");
    }),
};
