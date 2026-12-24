"use client";

import { isDefinedError } from "@orpc/client";
import { useQuery } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

import { AgentPanel } from "./agent-panel";
import { CampaignNotFound } from "./campaign-not-found";
import { CampaignPlan } from "./campaign-plan";

const POLL_MS = 1500;

/**
 * The page of one **Campaign**. It loads the campaign and follows the agent while it works; both
 * sides get the same data, so they can never disagree.
 */
export function CampaignWorkspace({ campaignId }: { campaignId: string }) {
  const { data: campaign, error } = useQuery(
    orpc.campaign.get.queryOptions({
      input: { campaignId },
      refetchInterval: ({ state }) => (state.data?.state === "planning" ? POLL_MS : false),
    }),
  );

  if (isDefinedError(error)) return <CampaignNotFound />;

  return (
    <main className="flex flex-1 flex-col lg:h-[calc(100svh-2.75rem)] lg:flex-none lg:flex-row">
      <AgentPanel campaign={campaign} />
      <CampaignPlan campaign={campaign} />
    </main>
  );
}
