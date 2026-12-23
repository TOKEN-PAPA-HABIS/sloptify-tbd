import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

/* Figma: Banner. Children in order: icon, AlertTitle, AlertDescription, AlertAction. */
const alertVariants = cva(
  "group/alert grid w-full grid-cols-[1fr] items-start gap-x-2.5 gap-y-0.5 rounded-lg border p-3 text-left text-xs has-data-[slot=alert-action]:grid-cols-[1fr_auto] has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:has-data-[slot=alert-action]:grid-cols-[auto_1fr_auto] *:[svg]:row-span-2 *:[svg]:translate-y-px *:[svg:not([class*='size-'])]:size-3.5",
  {
    variants: {
      variant: {
        default: "border-agent-border bg-agent *:[svg]:text-muted-foreground",
        info: "border-info-border bg-info *:[svg]:text-info-foreground",
        success: "border-success-border bg-success *:[svg]:text-success-foreground",
        warning: "border-warning-border bg-warning *:[svg]:text-warning-foreground",
        danger: "border-danger-border bg-danger *:[svg]:text-danger-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Alert({
  className,
  variant,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn("font-medium text-foreground group-has-[>svg]/alert:col-start-2", className)}
      {...props}
    />
  );
}

function AlertDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        "text-pretty text-muted-foreground group-has-[>svg]/alert:col-start-2 [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground",
        className,
      )}
      {...props}
    />
  );
}

/** Outline buttons inside take the banner's own edge colour. */
function AlertAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-action"
      className={cn(
        "-col-end-1 row-span-2 row-start-1 flex items-center gap-2.5 self-center border-inherit",
        className,
      )}
      {...props}
    />
  );
}

export { Alert, AlertTitle, AlertDescription, AlertAction };
