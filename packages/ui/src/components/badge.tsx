import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const badgeVariants = cva(
  "group/badge inline-flex h-4.5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-sm px-1.5 text-2xs font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring [&>svg]:pointer-events-none [&>svg]:size-2.5",
  {
    variants: {
      variant: {
        default: "bg-emphasis text-muted-foreground [--badge-dot:var(--subtle-foreground)]",
        brand: "bg-primary-subtle text-gate-foreground [--badge-dot:var(--primary-accent)]",
        success: "bg-success text-success-foreground [--badge-dot:var(--success-solid)]",
        warning: "bg-warning text-warning-foreground [--badge-dot:var(--warning-solid)]",
        danger: "bg-danger text-danger-foreground [--badge-dot:var(--danger-solid)]",
        info: "bg-info text-info-foreground [--badge-dot:var(--info-solid)]",
        agent: "bg-agent text-agent-foreground [--badge-dot:var(--muted-foreground)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props,
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  });
}

/** A status dot in the badge's own colour. Place it before the label. */
function BadgeDot({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="badge-dot"
      aria-hidden
      className={cn("size-1.5 rounded-full bg-(--badge-dot)", className)}
      {...props}
    />
  );
}

export { Badge, BadgeDot, badgeVariants };
