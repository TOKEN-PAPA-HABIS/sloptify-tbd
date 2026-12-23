import { Spinner } from "@visora/ui/components/spinner";

export default function SpinnerExample() {
  return (
    <div className="flex items-center gap-2 text-muted-foreground">
      <Spinner aria-hidden />
      Reading your posts
    </div>
  );
}
