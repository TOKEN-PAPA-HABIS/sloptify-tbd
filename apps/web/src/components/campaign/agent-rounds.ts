import type { PlanStep } from "@visora/api/contracts/agent-run";
import type { Campaign } from "@visora/api/contracts/campaign";

/** `corrected`: the agent made a mistake here and solved it alone, so it is no error to the user. */
export type LineStatus = "done" | "active" | "waiting" | "corrected" | "paused" | "failed";

export type Line = {
  key: string;
  status: LineStatus;
  /** A key of `campaign.agent.steps`. */
  text: "read" | "brandKit" | "products" | "plan" | "change" | "correct" | "approval" | "approved";
  /** What the step found: a version or a number of things. */
  value?: number;
};

export type Round = {
  key: string;
  /** What the user asked for: the **Goal**, or a change request. */
  request: string;
  lines: Line[];
  /** Set once the agent has shown a plan for this request. */
  answer: { reply: string | null } | null;
};

function toLine({ tool, status, result, createdAt }: PlanStep, first: boolean): Line | null {
  const key = `${tool} ${createdAt.getTime()}`;
  if (status === "error") {
    // The other tools have nothing to correct that the user would understand.
    return tool === "plan_campaign" ? { key, status: "corrected", text: "correct" } : null;
  }
  // `withEnding` shows what the agent does now.
  if (status === "running") return null;
  switch (tool) {
    case "get_brand_kit":
      return {
        key,
        status: "done",
        text: "brandKit",
        value: result?.type === "brand_kit" ? result.version : undefined,
      };
    case "get_products":
      return {
        key,
        status: "done",
        text: "products",
        value: result?.type === "products" ? result.count : undefined,
      };
    case "plan_campaign":
      return {
        key,
        status: "done",
        text: first ? "plan" : "change",
        value: result?.type === "plan" ? result.itemCount : undefined,
      };
  }
  // What came of an approval shows in `withEnding`, or as the next request.
  return null;
}

/** The lines of one request. Several mistakes in a row show as one. */
function toLines(steps: PlanStep[], first: boolean) {
  const lines: Line[] = [];
  for (const step of steps) {
    const line = toLine(step, first);
    if (line && !(line.text === "correct" && lines.at(-1)?.text === "correct")) lines.push(line);
  }
  return lines;
}

/** Adds where the run stands now to the lines of the last request. */
function withEnding({ state, run }: Campaign, { lines, answer }: Round, first: boolean): Line[] {
  /** The work that is not finished: a correction, or the step that comes next. */
  const unfinished = (status: LineStatus): Line[] => {
    if (answer) return lines;
    const last = lines.at(-1);
    if (last?.text === "correct") return [...lines.slice(0, -1), { ...last, status }];
    const text = run.steps.length === 0 ? "read" : first ? "plan" : "change";
    return [...lines, { key: "unfinished", status, text }];
  };

  switch (state) {
    case "planning":
      return [...unfinished("active"), { key: "approval", status: "waiting", text: "approval" }];
    case "paused":
      return unfinished("paused");
    case "failed":
      return run.error === "goal_declined" ? lines : unfinished("failed");
    case "plan_review":
      return [...lines, { key: "approval", status: "waiting", text: "approval" }];
    case "plan_approved":
      return [...lines, { key: "approval", status: "done", text: "approved" }];
  }
}

/**
 * The conversation in the agent panel: each request of the user with what the agent did for it. A
 * step belongs to the last request before it.
 */
export function toRounds(campaign: Campaign): Round[] {
  const { goal, changeRequests } = campaign;
  const requests = [
    { text: goal, from: 0 },
    ...changeRequests.map(({ note, createdAt }) => ({ text: note, from: createdAt.getTime() })),
  ];
  return requests.map(({ text, from }, index) => {
    const until = requests[index + 1]?.from ?? Infinity;
    const steps = campaign.steps.filter(({ createdAt }) => {
      const time = createdAt.getTime();
      return time >= from && time < until;
    });
    const first = index === 0;
    const latest = (tool: PlanStep["tool"]) =>
      steps.findLast((step) => step.tool === tool && step.status === "ok");
    const result = latest("plan_campaign")?.result;
    const round: Round = {
      key: String(index),
      request: text,
      lines: toLines(steps, first),
      answer: latest("request_approval")
        ? { reply: result?.type === "plan" ? result.reply : null }
        : null,
    };
    const last = index === requests.length - 1;
    return last ? { ...round, lines: withEnding(campaign, round, first) } : round;
  });
}
