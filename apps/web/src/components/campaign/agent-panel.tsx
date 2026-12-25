import type { Campaign } from "@visora/api/contracts/campaign";
import { Bubble, BubbleContent } from "@visora/ui/components/bubble";
import { Message, MessageAvatar, MessageContent } from "@visora/ui/components/message";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@visora/ui/components/message-scroller";
import { Skeleton } from "@visora/ui/components/skeleton";
import { BotIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { UserAvatar } from "@/components/user-avatar";

import { AgentActions, AgentInput } from "./agent-actions";
import { AgentLines } from "./agent-lines";
import { AgentMessage } from "./agent-message";
import { type Round, toRounds } from "./agent-rounds";
import { CampaignStatus } from "./campaign-status";
import { CONVERSATION } from "./use-keep-focus";

type Props = {
  /** Undefined while the page loads. */
  campaign: Campaign | undefined;
  userName: string;
};

/**
 * What the agent does for this **Campaign**, and the one place to ask it for something. Everything
 * the agent says is fixed text, except its sentence about what it changed.
 */
export function AgentPanel({ campaign, userName }: Props) {
  const t = useTranslations("campaign.agent");

  return (
    <aside
      aria-labelledby="agent-panel-title"
      className="flex shrink-0 flex-col border-b bg-card lg:w-90 lg:border-r lg:border-b-0"
    >
      <header className="flex h-10 shrink-0 items-center gap-2 px-4">
        <BotIcon className="size-3.5" />
        <h2 id="agent-panel-title" className="mr-auto font-semibold">
          {t("title")}
        </h2>
        {/* Tells a screen reader when the agent is done. */}
        <div role="status">
          {campaign && <CampaignStatus state={campaign.state} error={campaign.run.error} />}
        </div>
      </header>
      {campaign ? (
        <>
          <Conversation campaign={campaign} userName={userName} />
          <AgentInput campaign={campaign} />
        </>
      ) : (
        <div className="flex gap-2 px-4 py-2">
          <Skeleton className="size-6 rounded-full" />
          <Skeleton className="h-12 flex-1" />
        </div>
      )}
    </aside>
  );
}

function Conversation({ campaign, userName }: { campaign: Campaign; userName: string }) {
  const t = useTranslations("campaign.agent");
  const rounds = toRounds(campaign);

  return (
    <MessageScrollerProvider autoScroll defaultScrollPosition="end">
      {/* On a small screen the plan has to stay within reach below a long conversation. */}
      <MessageScroller className="h-auto max-h-[60svh] lg:max-h-none lg:flex-1">
        <MessageScrollerViewport id={CONVERSATION} aria-label={t("conversation")}>
          <MessageScrollerContent className="gap-3.5 px-4 py-2">
            {rounds.map((round, index) => (
              <RoundMessages
                key={round.key}
                round={round}
                first={index === 0}
                campaign={campaign}
                userName={userName}
              />
            ))}
            <AgentActions campaign={campaign} />
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton label={t("latest")} />
      </MessageScroller>
    </MessageScrollerProvider>
  );
}

function RoundMessages({
  round: { key, request, lines, answer },
  first,
  campaign,
  userName,
}: {
  round: Round;
  first: boolean;
  campaign: Campaign;
  userName: string;
}) {
  const t = useTranslations("campaign.agent");

  return (
    <>
      <MessageScrollerItem messageId={`request-${key}`} scrollAnchor>
        <Message className="gap-2">
          <MessageAvatar className="min-w-0 self-start bg-transparent" aria-hidden>
            <UserAvatar name={userName} />
          </MessageAvatar>
          <MessageContent>
            <Bubble variant="muted" className="w-full max-w-full">
              <BubbleContent className="w-full whitespace-pre-line">
                <span className="sr-only">{t("you")}: </span>
                {request}
              </BubbleContent>
            </Bubble>
          </MessageContent>
        </Message>
      </MessageScrollerItem>
      {first && campaign.run.error !== "goal_declined" && (
        <AgentMessage id="intro">{t("intro")}</AgentMessage>
      )}
      {lines.length > 0 && (
        <MessageScrollerItem messageId={`steps-${key}`}>
          <AgentLines lines={lines} error={campaign.run.error} />
        </MessageScrollerItem>
      )}
      {answer && first && campaign.state !== "plan_approved" && (
        <AgentMessage id="ready">{t("ready")}</AgentMessage>
      )}
      {answer && !first && (
        <AgentMessage id={`answer-${key}`}>{answer.reply ?? t("changed")}</AgentMessage>
      )}
    </>
  );
}
