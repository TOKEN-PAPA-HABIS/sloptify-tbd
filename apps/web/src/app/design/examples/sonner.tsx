"use client";

import { Button } from "@visora/ui/components/button";
import { toast } from "sonner";

const kinds = ["success", "error", "info", "warning", "loading"] as const;

export default function ToastExample() {
  return (
    <div className="flex flex-wrap gap-3">
      {kinds.map((kind) => (
        <Button
          key={kind}
          variant="outline"
          onClick={() =>
            toast[kind]("Toast title", {
              description: "A short note.",
              action: { label: "Undo", onClick: () => {} },
            })
          }
        >
          Toast: {kind}
        </Button>
      ))}
    </div>
  );
}
