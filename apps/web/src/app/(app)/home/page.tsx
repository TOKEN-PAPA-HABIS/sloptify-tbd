import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { CampaignRows } from "@/components/campaign/campaign-rows";
import { GoalBox } from "@/components/campaign/goal-box";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("home");
  return { title: t("title") };
}

export default function HomePage() {
  const t = useTranslations("home");

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-9 p-6">
      <h1 className="sr-only">{t("title")}</h1>
      <GoalBox />
      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold">{t("campaigns")}</h2>
        <CampaignRows />
      </section>
    </main>
  );
}
