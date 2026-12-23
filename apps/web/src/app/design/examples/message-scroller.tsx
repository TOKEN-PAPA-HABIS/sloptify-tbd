import { Bubble, BubbleContent } from "@visora/ui/components/bubble";
import { Message, MessageContent } from "@visora/ui/components/message";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@visora/ui/components/message-scroller";

const messages = [
  "20% off iced coffee, 12 to 14 December",
  "I suggest two feed posts and one story. Is that right?",
  "Yes, and use the terrace photo",
  "Done. The plan is ready for your approval.",
  "Make the headline shorter",
  "Shortened to “Iced coffee, 20% off”.",
];

export default function MessageScrollerExample() {
  return (
    <div className="h-52 w-80 max-w-full rounded-lg border bg-card">
      <MessageScrollerProvider>
        <MessageScroller>
          <MessageScrollerViewport>
            <MessageScrollerContent className="p-3">
              {messages.map((text, index) => {
                const fromUser = index % 2 === 0;

                return (
                  <MessageScrollerItem key={text} messageId={text} scrollAnchor={fromUser}>
                    <Message align={fromUser ? "end" : "start"}>
                      <MessageContent>
                        <Bubble variant={fromUser ? "default" : "muted"}>
                          <BubbleContent>{text}</BubbleContent>
                        </Bubble>
                      </MessageContent>
                    </Message>
                  </MessageScrollerItem>
                );
              })}
            </MessageScrollerContent>
          </MessageScrollerViewport>
          <MessageScrollerButton label="Go to the latest message" />
        </MessageScroller>
      </MessageScrollerProvider>
    </div>
  );
}
