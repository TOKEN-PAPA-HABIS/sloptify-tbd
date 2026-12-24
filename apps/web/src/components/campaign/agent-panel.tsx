import type { Campaign } from "@visora/api/contracts/campaign";
import { Bubble, BubbleContent } from "@visora/ui/components/bubble";
import { Message, MessageContent } from "@visora/ui/components/message";
import { Skeleton } from "@visora/ui/components/skeleton";
import { BotIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { CampaignStatus } from "./campaign-status";

/** What the agent does for this **Campaign**. Undefined while the page loads. */
export function AgentPanel({ campaign }: { campaign: Campaign | undefined }) {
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
        <div role="status">{campaign && <CampaignStatus state={campaign.state} />}</div>
      </header>
      <div className="flex flex-col gap-3.5 px-4 pt-2 pb-4 lg:overflow-y-auto">
        {campaign ? (
          <Message align="end">
            <MessageContent>
              <Bubble variant="muted">
                <BubbleContent className="whitespace-pre-line">{campaign.goal}</BubbleContent>
              </Bubble>
            </MessageContent>
          </Message>
        ) : (
          <Skeleton className="h-12 w-4/5 self-end" />
        )}
      </div>
    </aside>
  );
}
