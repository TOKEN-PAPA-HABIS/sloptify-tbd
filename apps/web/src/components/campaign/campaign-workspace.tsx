"use client";

import { isDefinedError } from "@orpc/client";
import { useQuery } from "@tanstack/react-query";

import { LoadError } from "@/components/load-error";
import { orpc } from "@/utils/orpc";

import { AgentPanel } from "./agent-panel";
import { CampaignNotFound } from "./campaign-not-found";
import { CampaignPlan } from "./campaign-plan";

const POLL_MS = 1500;

/**
 * The page of one **Campaign**. It loads the campaign and follows the agent while it works; both
 * sides get the same data, so they can never disagree.
 */
export function CampaignWorkspace({
  campaignId,
  userName,
}: {
  campaignId: string;
  userName: string;
}) {
  const {
    data: campaign,
    error,
    refetch,
    isFetching,
  } = useQuery(
    orpc.campaign.get.queryOptions({
      input: { campaignId },
      refetchInterval: ({ state }) => (state.data?.state === "planning" ? POLL_MS : false),
    }),
  );

  if (isDefinedError(error) && error.code === "CAMPAIGN_NOT_FOUND") return <CampaignNotFound />;
  // With an older answer on the screen, a failed poll is no reason to take it away.
  if (error && !campaign) {
    return (
      <main className="flex flex-1 flex-col">
        <LoadError onRetry={() => void refetch()} retrying={isFetching} />
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col lg:h-[calc(100svh-2.75rem)] lg:flex-none lg:flex-row">
      <AgentPanel campaign={campaign} userName={userName} />
      <CampaignPlan campaign={campaign} />
    </main>
  );
}
