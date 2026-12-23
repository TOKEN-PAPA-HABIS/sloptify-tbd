# 0002. A hand-written agent loop whose jobs end at every approval

- **Status:** Accepted; the choice of `@anthropic-ai/sdk` is superseded by 0010
- **Date:** 2026-12-16

## Context

The agent must stop at three human approvals (brand kit, plan, asset) and wait for minutes, hours or days. Judges score visible tool calls, task decomposition and human-in-the-loop, and the final round includes a code-ownership Q&A, so the team must be able to explain how the agent works. Runs must survive page refreshes, container restarts and provider quota errors.

## Decision

- The agent is a **hand-written tool-use loop** on `@anthropic-ai/sdk`, with no agent framework.
- Runs execute in a separate **`apps/worker`** process that consumes a **pg-boss** queue stored in the existing Postgres.
- All run state lives in the database: the message history on `agent_run`, and every tool call as an `agent_step` row that the UI polls.
- When the model asks for approval, the worker records a pending `approval`, saves the history without that tool result, and **ends the job**. Nothing waits in memory. Deciding the approval enqueues a resume job that appends the decision as the tool result and continues the loop.
- A provider quota or credit error leaves the run paused and resumable, not failed.

## Consequences

- Any run can be resumed from the database, which makes restarts, deploys and long human waits harmless.
- The loop, the gates and the retry policy are our own code, which is easy to explain and to test with `bun test`, but we own every edge case a framework would have handled.
- A worker process and a queue are added to the deployment: one more container and log to watch. If the worker is down, the web app still works, but runs stay `queued`.
- The UI shows progress by polling, not streaming; streaming is considered only after the feature freeze.

## Alternatives considered

- **An agent framework** (Vercel AI SDK agents, LangGraph, the Claude Agent SDK): faster to start, but stopping mid-run for a human and resuming days later means fighting the framework's own state model, and it hides the loop the judges ask about.
- **Running the loop inside the Next.js request or a server action**: dies with the request and cannot wait for a human.
- **Consuming the queue inside the Next.js server process** (added 2026-12-23): enough while the agent only calls a model API, and one container fewer. Rejected because the same worker will render PNGs and cut out product photos, which needs about 1.6 GB of RAM (ADR 0012), and running out of memory there must not take the web app down. A separate process also gets its own time to finish or hand back jobs on a restart, and keeps the model API key out of the web app. We split it from the start because the architecture may not change after submission.
- **Cloudflare Workflows or another hosted orchestrator**: only fits the rejected Cloudflare deployment (ADR 0001).
