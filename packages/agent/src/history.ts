import type { ModelMessage, ToolResultPart } from "ai";

// Helpers for `agent_run.messages`. The history only ever grows: Claude's thinking blocks are tied
// to everything before them, so changing an earlier message breaks the run.

/**
 * The messages as Postgres gives them back, so the model gets the same history on every call. JSON
 * cannot hold bytes, so an image becomes a base64 string.
 */
export function asStored(messages: ModelMessage[]): ModelMessage[] {
  const json = JSON.stringify(messages, function (this: Record<string, unknown>, key, value) {
    const original = this[key];
    return original instanceof Uint8Array ? Buffer.from(original).toString("base64") : value;
  });
  return JSON.parse(json);
}

type ToolCall = { toolCallId: string; toolName: string };

export const countTurns = (messages: ModelMessage[]) =>
  messages.filter((message) => message.role === "assistant").length;

export function toolCalls(messages: ModelMessage[]): ToolCall[] {
  return messages.flatMap((message) =>
    message.role === "assistant" && typeof message.content !== "string"
      ? message.content.filter((part) => part.type === "tool-call")
      : [],
  );
}

/** Calls the model still needs an answer to: the `request_approval` the run stopped at. */
export function openToolCalls(messages: ModelMessage[]) {
  const answered = new Set(
    messages.flatMap((message) =>
      message.role === "tool"
        ? message.content.flatMap((part) => (part.type === "tool-result" ? part.toolCallId : []))
        : [],
    ),
  );
  return toolCalls(messages).filter((call) => !answered.has(call.toolCallId));
}

/** Gives every call the same answer. */
export function answer(calls: ToolCall[], output: ToolResultPart["output"]): ModelMessage {
  return {
    role: "tool",
    content: calls.map(({ toolCallId, toolName }) => ({
      type: "tool-result",
      toolCallId,
      toolName,
      output,
    })),
  };
}
