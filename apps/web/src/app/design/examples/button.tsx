import { Button } from "@visora/ui/components/button";
import { PencilIcon, PlusIcon } from "lucide-react";

import { AgentIcon } from "@/components/agent-icon";

const variants = [
  "default",
  "outline",
  "secondary",
  "ghost",
  "destructive",
  "agent",
  "link",
] as const;

export default function ButtonExample() {
  return (
    <div className="flex flex-col gap-3">
      {variants.map((variant) => (
        <div key={variant} className="flex flex-wrap items-center gap-3">
          <code className="w-20 font-mono text-2xs text-muted-foreground">{variant}</code>
          <Button variant={variant} size="sm">
            Small
          </Button>
          <Button variant={variant}>Default</Button>
          <Button variant={variant}>
            {variant === "agent" ? <AgentIcon /> : <PlusIcon />}
            With icon
          </Button>
          <Button variant={variant} disabled>
            Disabled
          </Button>
          <Button variant={variant} loading>
            Loading
          </Button>
          <Button variant={variant} size="icon-sm" aria-label="Edit">
            <PencilIcon />
          </Button>
          <Button variant={variant} size="icon" aria-label="Edit">
            <PencilIcon />
          </Button>
        </div>
      ))}
    </div>
  );
}
