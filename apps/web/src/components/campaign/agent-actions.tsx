"use client";

import { isDefinedError } from "@orpc/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { changeNoteSchema } from "@visora/api/contracts/approval";
import {
  type Campaign,
  MAX_CAMPAIGNS_PER_MONTH,
  MAX_PLAN_CHANGES,
  goalSchema,
} from "@visora/api/contracts/campaign";
import { Button } from "@visora/ui/components/button";
import { useTranslations } from "next-intl";

import { orpc } from "@/utils/orpc";

import { AgentComposer } from "./agent-composer";
import { AgentMessage } from "./agent-message";

/**
 * Loads the campaign again after a change. Also after an error the procedure declares, because then
 * the campaign is no longer what this page shows.
 */
function useReload() {
  const queryClient = useQueryClient();
  const reload = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: orpc.campaign.get.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.campaign.list.key() }),
    ]);
  return {
    onSuccess: reload,
    onError: (error: Error) => (isDefinedError(error) ? reload() : undefined),
  };
}

type Retried = ReturnType<typeof useRetry>;
const useRetry = () => useMutation(orpc.campaign.retry.mutationOptions(useReload()));

function useRetryError({ error }: Retried) {
  const t = useTranslations("campaign.agent");
  if (!error) return null;
  return isDefinedError(error) && error.code === "CAMPAIGN_LIMIT"
    ? t("limit", { limit: MAX_CAMPAIGNS_PER_MONTH })
    : t("actionFailed");
}

/** What the agent says when it stopped, with the button that lets it go on. */
export function AgentActions({ campaign: { id, state, run } }: { campaign: Campaign }) {
  const t = useTranslations("campaign.agent");
  const resume = useMutation(orpc.agentRun.resume.mutationOptions(useReload()));
  const retry = useRetry();
  const retryError = useRetryError(retry);
  const problem = resume.error ? t("actionFailed") : retryError;

  if (state !== "paused" && state !== "failed") return null;
  if (run.error === "goal_declined")
    return <AgentMessage id="ending">{t("declined")}</AgentMessage>;

  return (
    <AgentMessage id="ending">
      {t(state)}
      <Button
        variant="outline"
        size="sm"
        className="mt-2 flex text-foreground"
        loading={resume.isPending || retry.isPending}
        onClick={() =>
          state === "paused" ? resume.mutate({ runId: run.id }) : retry.mutate({ campaignId: id })
        }
      >
        {t(state === "paused" ? "resume" : "retry")}
      </Button>
      {problem && (
        <p role="alert" className="mt-1.5 text-danger-foreground">
          {problem}
        </p>
      )}
    </AgentMessage>
  );
}

/** Where the user writes to the agent, when there is something to write. */
export function AgentInput({ campaign }: { campaign: Campaign }) {
  if (campaign.state === "plan_review" || campaign.state === "planning") {
    return <ChangeRequest campaign={campaign} />;
  }
  if (campaign.run.error === "goal_declined") return <NewGoal campaignId={campaign.id} />;
  return null;
}

function ChangeRequest({
  campaign,
}: {
  campaign: Extract<Campaign, { state: "planning" | "plan_review" }>;
}) {
  const t = useTranslations("campaign.agent");
  const decide = useMutation(orpc.approval.decide.mutationOptions(useReload()));
  const reviewing = campaign.state === "plan_review";
  const left = reviewing ? campaign.changesLeft : MAX_PLAN_CHANGES - campaign.changeRequests.length;

  if (left <= 0) {
    return <p className="shrink-0 border-t px-4 py-3 text-muted-foreground">{t("change.none")}</p>;
  }
  return (
    <AgentComposer
      label={t("change.label")}
      placeholder={t("change.placeholder")}
      hint={reviewing ? t("change.left", { left, limit: MAX_PLAN_CHANGES }) : t("change.wait")}
      schema={changeNoteSchema}
      blocked={!reviewing}
      error={decide.error && t("actionFailed")}
      onSend={async (note) => {
        if (!reviewing) return;
        await decide.mutateAsync({ approvalId: campaign.approvalId, decision: "rejected", note });
      }}
    />
  );
}

/** Another **Goal**, after the agent declined the first one. */
function NewGoal({ campaignId }: { campaignId: string }) {
  const t = useTranslations("campaign.agent.newGoal");
  const retry = useRetry();

  return (
    <AgentComposer
      label={t("label")}
      placeholder={t("placeholder")}
      hint={t("hint")}
      schema={goalSchema}
      error={useRetryError(retry)}
      onSend={(goal) => retry.mutateAsync({ campaignId, goal })}
    />
  );
}
