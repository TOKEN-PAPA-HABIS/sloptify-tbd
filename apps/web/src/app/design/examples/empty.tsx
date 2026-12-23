import { Button } from "@visora/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@visora/ui/components/empty";
import { FolderIcon } from "lucide-react";

export default function EmptyExample() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <FolderIcon />
        </EmptyMedia>
        <EmptyTitle>No campaigns yet</EmptyTitle>
        <EmptyDescription>Say what will appear here and how to start.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button>Create campaign</Button>
      </EmptyContent>
    </Empty>
  );
}
