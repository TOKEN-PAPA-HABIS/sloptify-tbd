"use client";

import { Button } from "@visora/ui/components/button";
import { CheckIcon, CodeIcon, CopyIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export function CodeBlock({ code, label }: { code: string; label: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      toast.error("The browser blocked the copy", { description: "Show the code and select it." });
      return;
    }

    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-1">
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={open}
          aria-label={`${open ? "Hide" : "Show"} code: ${label}`}
          onClick={() => setOpen(!open)}
        >
          <CodeIcon />
          {open ? "Hide code" : "Show code"}
        </Button>
        <Button variant="ghost" size="sm" aria-label={`Copy code: ${label}`} onClick={copy}>
          {copied ? <CheckIcon /> : <CopyIcon />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      {open && (
        <pre className="max-h-96 overflow-auto rounded-lg border bg-card p-3 font-mono text-xs">
          {code}
        </pre>
      )}
    </div>
  );
}
