import { type RefObject, useLayoutEffect } from "react";

/** The id of the scroll area of the agent panel. */
export const CONVERSATION = "agent-conversation";

/**
 * Moves the focus to the conversation when the part of the panel that has it disappears, for example
 * after "Coba lagi". A keyboard user would otherwise start again at the top of the page.
 */
export function useKeepFocus(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const element = ref.current;
    return () => {
      if (element?.contains(document.activeElement)) document.getElementById(CONVERSATION)?.focus();
    };
  }, [ref]);
}
