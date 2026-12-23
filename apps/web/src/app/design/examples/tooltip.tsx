import { Button } from "@visora/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@visora/ui/components/tooltip";
import { UndoIcon } from "lucide-react";

export default function TooltipExample() {
  return (
    <Tooltip>
      <TooltipTrigger render={<Button variant="ghost" size="icon" aria-label="Undo" />}>
        <UndoIcon />
      </TooltipTrigger>
      <TooltipContent>Undo</TooltipContent>
    </Tooltip>
  );
}
