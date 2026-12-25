import type { Campaign } from "@visora/api/contracts/campaign";
import { Badge, BadgeDot } from "@visora/ui/components/badge";
import { Spinner } from "@visora/ui/components/spinner";
import { useTranslations } from "next-intl";

type Props = {
  state: Campaign["state"];
  /** Why the run is paused or failed. */
  error: Campaign["run"]["error"];
};

const variants = {
  planning: "agent",
  paused: "warning",
  failed: "danger",
  // The agent did its work; the user only has to ask for something else.
  declined: "warning",
  plan_review: "success",
  plan_approved: "success",
} as const satisfies Record<Campaign["state"] | "declined", string>;

export function CampaignStatus({ state, error }: Props) {
  const t = useTranslations("campaign.state");

  const shown = state === "failed" && error === "goal_declined" ? "declined" : state;

  return (
    <Badge variant={variants[shown]}>
      {state === "planning" ? <Spinner aria-hidden /> : <BadgeDot />}
      {t(shown)}
    </Badge>
  );
}
