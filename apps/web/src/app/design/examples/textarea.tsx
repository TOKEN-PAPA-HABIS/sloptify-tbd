import { Textarea } from "@visora/ui/components/textarea";

export default function TextareaExample() {
  return (
    <Textarea
      aria-label="Revision note"
      placeholder="What should change?"
      className="w-80 max-w-full"
    />
  );
}
