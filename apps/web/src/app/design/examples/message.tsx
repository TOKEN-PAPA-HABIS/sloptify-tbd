import { Bubble, BubbleContent } from "@visora/ui/components/bubble";
import { Message, MessageAvatar, MessageContent } from "@visora/ui/components/message";

import { AgentIcon } from "@/components/agent-icon";
import { UserAvatar } from "@/components/user-avatar";

export default function MessageExample() {
  return (
    <div className="flex w-80 max-w-full flex-col gap-3.5 rounded-lg bg-card p-3">
      <Message className="gap-2">
        <MessageAvatar aria-hidden className="min-w-0 self-start bg-transparent">
          <UserAvatar name="Kopi Senja" />
        </MessageAvatar>
        <MessageContent>
          <Bubble variant="muted" className="w-full max-w-full">
            <BubbleContent className="w-full">20% off iced coffee, 12 to 14 December</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
      <Message className="gap-2">
        <MessageAvatar
          aria-hidden
          className="size-6 min-w-0 self-start bg-agent-gradient text-white"
        >
          <AgentIcon className="size-2.5" />
        </MessageAvatar>
        <MessageContent className="py-1 text-muted-foreground">
          The plan is ready. Is there anything you want to change?
        </MessageContent>
      </Message>
    </div>
  );
}
