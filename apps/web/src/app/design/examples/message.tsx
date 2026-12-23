import { Bubble, BubbleContent } from "@visora/ui/components/bubble";
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageHeader,
} from "@visora/ui/components/message";

import { AgentIcon } from "@/components/agent-icon";

export default function MessageExample() {
  return (
    <div className="flex w-80 max-w-full flex-col gap-4 rounded-lg bg-card p-3">
      <Message align="end">
        <MessageContent>
          <Bubble>
            <BubbleContent>20% off iced coffee, 12 to 14 December</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
      <Message>
        <MessageAvatar className="size-8 self-start bg-agent-gradient text-white">
          <AgentIcon />
        </MessageAvatar>
        <MessageContent>
          <MessageHeader>Visora</MessageHeader>
          <Bubble variant="muted">
            <BubbleContent>I suggest two feed posts and one story. Is that right?</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    </div>
  );
}
