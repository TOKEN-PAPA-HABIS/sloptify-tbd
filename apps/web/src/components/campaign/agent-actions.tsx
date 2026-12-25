"use client";

import { ORPCError } from "@orpc/client";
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
import { useRef } from "react";

import { orpc } from "@/utils/orpc";

import { AgentComposer } from "./agent-composer";
import { AgentMessage } from "./agent-message";
import { useKeepFocus } from "./use-keep-focus";

/**
 * Loads the campaign again after a change, and also after an error: the campaign may no longer be
 * what this page shows, or the change was saved and only the answer got lost.
 */
function useReload() {
  const queryClient = useQueryClient();
  const reload = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: orpc.campaign.get.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.campaign.list.key() }),
    ]);
  // Without a connection the reload would keep the user waiting for the error.
  return { onSuccess: reload, onError: () => void reload() };
}

const useRetry = () => useMutation(orpc.campaign.retry.mutationOptions(useReload()));

function useProblemText() {
  const t = useTranslations();
  return (error: Error | null) => {
    if (!error) return null;
    // Only an error the procedure declares says something about the campaign.
    if (!(error instanceof ORPCError && error.defined)) return t("campaign.agent.actionFailed");
    return error.code === "CAMPAIGN_LIMIT"
      ? t("goalBox.problems.CAMPAIGN_LIMIT", { limit: MAX_CAMPAIGNS_PER_MONTH })
      : t("campaign.agent.stale");
  };
}

/** What the agent says when it stopped, with the button that lets it go on. */
export function AgentActions({ campaign: { id, state, run } }: { campaign: Campaign }) {
  const t = useTranslations("campaign.agent");

  if (state !== "paused" && state !== "failed") return null;
  return (
    <AgentMessage id="ending">
      {run.error === "goal_declined" ? (
        t("declined")
      ) : (
        // A new stop starts without the error of the last one.
        <Continue key={`${run.id} ${state}`} campaignId={id} runId={run.id} state={state} />
      )}
    </AgentMessage>
  );
}

function Continue({
  campaignId,
  runId,
  state,
}: {
  campaignId: string;
  runId: string;
  state: "paused" | "failed";
}) {
  const t = useTranslations("campaign.agent");
  const problemText = useProblemText();
  const resume = useMutation(orpc.agentRun.resume.mutationOptions(useReload()));
  const retry = useRetry();
  const { isPending, error } = state === "paused" ? resume : retry;
  const problem = problemText(error);
  const ref = useRef<HTMLDivElement>(null);
  useKeepFocus(ref);

  return (
    <div ref={ref}>
      {t(state)}
      <Button
        variant="outline"
        size="sm"
        className="mt-2 flex text-foreground"
        loading={isPending}
        focusableWhenDisabled
        onClick={() =>
          state === "paused" ? resume.mutate({ runId }) : retry.mutate({ campaignId })
        }
      >
        {t(state === "paused" ? "resume" : "retry")}
      </Button>
      {problem && (
        <p role="alert" className="mt-1.5 text-danger-foreground">
          {problem}
        </p>
      )}
    </div>
  );
}

/** Where the user writes to the agent, until the plan is approved. */
export function AgentInput({ campaign }: { campaign: Campaign }) {
  if (campaign.state === "plan_approved") return null;
  if (campaign.run.error === "goal_declined") return <NewGoal campaignId={campaign.id} />;
  return <ChangeRequest campaign={campaign} />;
}

/** It stays while the agent works or has stopped, so a text that is not sent yet is not lost. */
function ChangeRequest({ campaign }: { campaign: Campaign }) {
  const t = useTranslations("campaign.agent.change");
  const problemText = useProblemText();
  const decide = useMutation(orpc.approval.decide.mutationOptions(useReload()));
  const approvalId = campaign.state === "plan_review" ? campaign.approvalId : null;
  const left = campaign.changesLeft;

  if (left === 0) {
    return <p className="shrink-0 border-t px-4 py-3 text-muted-foreground">{t("none")}</p>;
  }
  return (
    <AgentComposer
      label={t("label")}
      placeholder={t("placeholder")}
      hint={approvalId ? t("left", { left, limit: MAX_PLAN_CHANGES }) : t("wait")}
      schema={changeNoteSchema}
      blocked={!approvalId}
      // An error about an earlier plan says nothing about this one.
      error={decide.variables?.approvalId === approvalId ? problemText(decide.error) : null}
      onSend={async (note) => {
        if (approvalId) await decide.mutateAsync({ approvalId, decision: "rejected", note });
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
      error={useProblemText()(retry.error)}
      onSend={(goal) => retry.mutateAsync({ campaignId, goal })}
    />
  );
}
