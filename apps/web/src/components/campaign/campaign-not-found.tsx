import { Button } from "@visora/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@visora/ui/components/empty";
import { useTranslations } from "next-intl";
import Link from "next/link";

export function CampaignNotFound() {
  const t = useTranslations("campaign.notFound");

  return (
    <main className="flex flex-1 flex-col">
      <Empty>
        <EmptyHeader>
          <EmptyTitle>
            <h1>{t("title")}</h1>
          </EmptyTitle>
          <EmptyDescription>{t("text")}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" nativeButton={false} render={<Link href="/home" />}>
            {t("back")}
          </Button>
        </EmptyContent>
      </Empty>
    </main>
  );
}
