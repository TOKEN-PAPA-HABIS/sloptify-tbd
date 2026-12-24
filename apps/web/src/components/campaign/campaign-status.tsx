import type { Campaign } from "@visora/api/contracts/campaign";
import { Badge, BadgeDot } from "@visora/ui/components/badge";
import { Spinner } from "@visora/ui/components/spinner";
import { useTranslations } from "next-intl";

const variants = {
  planning: "agent",
  paused: "warning",
  failed: "danger",
  plan_review: "success",
  plan_approved: "success",
} as const satisfies Record<Campaign["state"], string>;

export function CampaignStatus({ state }: { state: Campaign["state"] }) {
  const t = useTranslations("campaign.state");

  return (
    <Badge variant={variants[state]}>
      {state === "planning" ? <Spinner aria-hidden /> : <BadgeDot />}
      {t(state)}
    </Badge>
  );
}
