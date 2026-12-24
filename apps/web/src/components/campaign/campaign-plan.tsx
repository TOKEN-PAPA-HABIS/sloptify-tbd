import type { Campaign } from "@visora/api/contracts/campaign";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@visora/ui/components/empty";
import { Skeleton } from "@visora/ui/components/skeleton";
import { ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

/**
 * The **Plan** of a **Campaign**. Undefined while the page loads. For now it only lists what the
 * agent proposed; #51 replaces it with the screen that changes and approves the plan.
 */
export function CampaignPlan({ campaign }: { campaign: Campaign | undefined }) {
  const t = useTranslations("campaign.plan");
  const plan = campaign?.plan;
  const waiting = !campaign || campaign.state === "planning";

  return (
    <section
      aria-label={t("label")}
      aria-busy={waiting}
      className="flex min-w-0 flex-1 flex-col gap-6 p-6 lg:overflow-y-auto"
    >
      <div className="flex flex-col gap-1.5">
        <Link
          href="/home"
          className="flex w-fit items-center gap-1 rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t("home")}
          <ChevronRightIcon aria-hidden className="size-2.5" />
        </Link>
        <h1 className="text-lg font-semibold">{plan?.name ?? t("label")}</h1>
        {plan && <p className="text-sm text-muted-foreground">{plan.summary.keyMessage}</p>}
      </div>

      {plan ? (
        <ol className="divide-y rounded-lg border bg-card">
          {plan.items.map(({ id, title, copy }) => (
            <li key={id} className="flex flex-col gap-0.5 px-3.5 py-2.5">
              <p className="font-medium">{title}</p>
              <p className="text-muted-foreground">{copy.headline}</p>
            </li>
          ))}
        </ol>
      ) : waiting ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-13" />
          <Skeleton className="h-13" />
          <Skeleton className="h-13" />
        </div>
      ) : (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyText")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </section>
  );
}
