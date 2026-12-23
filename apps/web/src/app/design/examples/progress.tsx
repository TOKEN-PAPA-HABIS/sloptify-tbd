import { Progress, ProgressLabel, ProgressValue } from "@visora/ui/components/progress";

export default function ProgressExample() {
  return (
    <div className="flex w-52 flex-col gap-4">
      <Progress value={60}>
        <ProgressLabel>Making 5 assets</ProgressLabel>
        <ProgressValue />
      </Progress>
      <Progress value={100} variant="success" aria-label="Done" />
      <Progress value={30} variant="danger" aria-label="Failed" />
    </div>
  );
}
