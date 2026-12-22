# 0010. AI SDK as the model layer, with our own loop around single calls

- **Status:** Accepted
- **Date:** 2026-12-22

## Context

ADR 0002 put the agent loop directly on `@anthropic-ai/sdk`, which would also have stored the message history in Anthropic's format. The team wants to be able to change model vendor later without rewriting the loop or the stored history. Everything else in ADR 0002 still holds: runs live in the database, jobs end at every **Approval**, and the team must be able to explain the loop in the code-ownership Q&A.

## Decision

- Every language-model call (the agent and the **Brand check**) goes through the **AI SDK** (`ai`, with `@ai-sdk/anthropic` as the only adapter for now).
- The loop stays ours. Each iteration makes **one `generateText` call without `stopWhen`**, so it covers one model turn and the tools that turn called. The loop then appends `result.responseMessages`, saves the history, and decides whether to continue.
- `request_approval` is a tool **without `execute`**. The SDK leaves its result missing, the job ends, and the resume job appends the decision as that call's tool result.
- `agent_run.messages` holds the SDK's `ModelMessage[]`.
- `AGENT_MODEL` and `QC_MODEL` are `vendor:model` strings (e.g. `anthropic:claude-opus-5-5`), resolved by a provider registry in `packages/agent`.
- `ai` and `@ai-sdk/*` are pinned to exact versions.

This supersedes only the choice of `@anthropic-ai/sdk` in ADR 0002. Backgrounds keep the `ImageProvider` interface (ADR 0004).

## Consequences

- Changing vendor means adding an adapter package, a registry entry and an API key. Prompts still need tuning and testing per model.
- A run finishes on the vendor it started with, because its history can hold vendor-specific data such as Claude's signed thinking blocks.
- State is never saved from SDK callbacks: `onStepEnd` swallows errors, so a failed database write would go unnoticed.
- Always pass a model from the registry. The SDK sends a bare string such as `"anthropic/claude-opus-5-5"` to Vercel's AI Gateway.
- History is saved after a turn's tools have run, so a crash in between repeats that turn. Tools must be safe to run twice.
- A major AI SDK upgrade can change the stored message format, so there are none before the competition ends.

## Alternatives considered

- **`@anthropic-ai/sdk` directly** (ADR 0002): one dependency fewer, but ties the loop and the stored history to one vendor.
- **Our own `ModelProvider` interface**: vendor-neutral, but we would write and maintain message translation that the AI SDK already provides.
- **The AI SDK's built-in loop** (`stopWhen`, `ToolLoopAgent`): less code, but progress could only be saved from callbacks that swallow errors, and it hides the loop the judges ask about.
- **TanStack AI**: also multi-vendor with approvals, but its durable approvals come with their own message, run and interrupt stores, which overlap `agent_run` and `approval`.
