import { Skeleton } from "@visora/ui/components/skeleton";

export default function SkeletonExample() {
  return (
    <div className="flex w-52 flex-col gap-2">
      <Skeleton className="h-24" />
      <Skeleton className="h-3" />
      <Skeleton className="h-3 w-2/3" />
    </div>
  );
}
