"use client";

import { useTheme } from "next-themes";
import { Toaster as Sonner, type ToasterProps } from "sonner";
import {
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
  CircleXIcon,
  Loader2Icon,
} from "lucide-react";

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-3.5 text-success-solid" />,
        info: <InfoIcon className="size-3.5 text-info-solid" />,
        warning: <TriangleAlertIcon className="size-3.5 text-warning-solid" />,
        error: <CircleXIcon className="size-3.5 text-danger-solid" />,
        loading: <Loader2Icon className="size-3.5 animate-spin text-primary-accent" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex w-(--width) items-start gap-2.5 rounded-lg border bg-popover px-3 py-2.5 font-sans text-xs text-popover-foreground shadow-lg",
          icon: "relative mt-px size-3.5 shrink-0",
          content: "flex min-w-0 flex-1 flex-col gap-0.5",
          title: "font-medium",
          description: "text-muted-foreground",
          actionButton: "shrink-0 font-medium text-link",
          cancelButton: "shrink-0 font-medium text-muted-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
