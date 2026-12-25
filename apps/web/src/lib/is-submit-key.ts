import type { KeyboardEvent } from "react";

/**
 * Enter sends a chat text and Shift+Enter starts a new line. Enter also confirms a word in some
 * keyboards, and that must not send anything.
 */
export const isSubmitKey = (event: KeyboardEvent) =>
  event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing;
