import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { z } from "zod";

import { CampaignWorkspace } from "@/components/campaign/campaign-workspace";
import { auth } from "@/services";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("campaign");
  return { title: t("title") };
}

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  // The layout has already sent everyone without a session to the sign-in page.
  const session = await auth.api.getSession({ headers: await headers() });

  return <CampaignWorkspace campaignId={id} userName={session?.user.name ?? ""} />;
}
