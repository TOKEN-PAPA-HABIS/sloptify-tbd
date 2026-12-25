import { Message, MessageAvatar, MessageContent } from "@visora/ui/components/message";
import { MessageScrollerItem } from "@visora/ui/components/message-scroller";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { AgentIcon } from "@/components/agent-icon";

/** Something the agent says. */
export function AgentMessage({ id, children }: { id: string; children: ReactNode }) {
  const t = useTranslations("campaign.agent");

  return (
    <MessageScrollerItem messageId={id}>
      <Message className="gap-2">
        <MessageAvatar
          aria-hidden
          className="size-6 min-w-0 self-start bg-agent-gradient text-white"
        >
          <AgentIcon className="size-2.5" />
        </MessageAvatar>
        <MessageContent className="py-1 text-muted-foreground">
          <div>
            <span className="sr-only">{t("agent")}: </span>
            {children}
          </div>
        </MessageContent>
      </Message>
    </MessageScrollerItem>
  );
}
