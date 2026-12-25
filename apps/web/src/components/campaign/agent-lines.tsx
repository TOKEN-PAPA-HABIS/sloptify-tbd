import type { AgentRunProgress } from "@visora/api/contracts/agent-run";
import { Marker, MarkerContent, MarkerIcon } from "@visora/ui/components/marker";
import { Spinner } from "@visora/ui/components/spinner";
import { cn } from "@visora/ui/lib/utils";
import {
  CircleCheckIcon,
  CirclePauseIcon,
  CircleXIcon,
  ClockIcon,
  RefreshCwIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import type { Line, LineStatus } from "./agent-rounds";

const icons = {
  done: <CircleCheckIcon className="text-success-foreground" />,
  active: <Spinner aria-hidden />,
  waiting: <ClockIcon className="text-subtle-foreground" />,
  corrected: <RefreshCwIcon className="text-muted-foreground" />,
  paused: <CirclePauseIcon className="text-warning-foreground" />,
  failed: <CircleXIcon className="text-danger-foreground" />,
} as const satisfies Record<LineStatus, React.ReactNode>;

type Props = {
  lines: Line[];
  /** Why the run stopped. Shown at the line where it did. */
  error: AgentRunProgress["error"];
};

/** The **Agent steps** of one request, each with its status. */
export function AgentLines({ lines, error }: Props) {
  const t = useTranslations("campaign.agent");

  return (
    <ol className="flex flex-col">
      {lines.map(({ key, status, text, value = 0 }) => (
        <Marker key={key} render={<li />} className="items-start py-1.5">
          <MarkerIcon className="mt-0.5">{icons[status]}</MarkerIcon>
          <MarkerContent
            className={cn(status === "waiting" ? "text-subtle-foreground" : "text-foreground")}
          >
            {t(`steps.${text}`, { value })}
            <span className="sr-only"> ({t(`stepStatus.${status}`)})</span>
            {(status === "failed" || status === "paused") && error && error !== "goal_declined" && (
              <span
                className={cn(
                  "block text-2xs",
                  status === "failed" ? "text-danger-foreground" : "text-warning-foreground",
                )}
              >
                {t(`reasons.${error}`)}
              </span>
            )}
          </MarkerContent>
        </Marker>
      ))}
    </ol>
  );
}
