import { Alert, AlertAction, AlertDescription, AlertTitle } from "@visora/ui/components/alert";
import { Button } from "@visora/ui/components/button";
import { CircleAlertIcon, CircleCheckIcon, InfoIcon, TriangleAlertIcon, XIcon } from "lucide-react";

import { AgentIcon } from "@/components/agent-icon";

const banners = [
  ["info", InfoIcon],
  ["success", CircleCheckIcon],
  ["warning", TriangleAlertIcon],
  ["danger", CircleAlertIcon],
  ["default", AgentIcon],
] as const;

export default function AlertExample() {
  return (
    <div className="flex max-w-140 flex-col gap-3">
      {banners.map(([variant, Icon]) => (
        <Alert key={variant} variant={variant}>
          <Icon />
          <AlertTitle>{variant}</AlertTitle>
          <AlertDescription>What happened and what the user can do.</AlertDescription>
          <AlertAction>
            <Button variant="outline" size="sm">
              Try again
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Close">
              <XIcon />
            </Button>
          </AlertAction>
        </Alert>
      ))}
    </div>
  );
}
