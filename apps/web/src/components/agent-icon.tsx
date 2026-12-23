import { cn } from "@visora/ui/lib/utils";

/** The agent's star. Use it only for the agent, never as decoration. */
export function AgentIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 14 14" aria-hidden className={cn("size-3.5 shrink-0", className)}>
      <path
        d="M7 0.5C7.43333 4.4 9.6 6.56667 13.5 7C9.6 7.43333 7.43333 9.6 7 13.5C6.56667 9.6 4.4 7.43333 0.5 7C4.4 6.56667 6.56667 4.4 7 0.5Z"
        fill="currentColor"
      />
    </svg>
  );
}
