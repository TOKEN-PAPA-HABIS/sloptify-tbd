import { Separator } from "@visora/ui/components/separator";

export default function SeparatorExample() {
  return (
    <div className="flex w-52 flex-col gap-3">
      Above
      <Separator />
      <div className="flex gap-3">
        Left
        <Separator orientation="vertical" />
        Right
      </div>
    </div>
  );
}
