import { Bubble, BubbleContent } from "@visora/ui/components/bubble";

const variants = ["default", "secondary", "muted", "tinted", "outline", "ghost", "danger"] as const;

export default function BubbleExample() {
  return (
    <div className="flex w-80 max-w-full flex-col gap-2 rounded-lg bg-card p-3">
      {variants.map((variant) => (
        <Bubble key={variant} variant={variant}>
          <BubbleContent>{variant}</BubbleContent>
        </Bubble>
      ))}
    </div>
  );
}
