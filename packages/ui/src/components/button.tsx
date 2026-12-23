"use client";

// A client component, so a trigger in a server component can pass it to `render` and keep its label.

import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

import { Spinner } from "@visora/ui/components/spinner";

const filledDisabled =
  "not-data-loading:disabled:bg-emphasis not-data-loading:disabled:text-subtle-foreground";

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-md border border-transparent text-xs font-medium whitespace-nowrap transition-[color,background-color,border-color,filter,scale] outline-none select-none focus-visible:ring-2 focus-visible:ring-ring active:scale-97 disabled:pointer-events-none motion-reduce:active:scale-100 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
  {
    variants: {
      variant: {
        default: `bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-pressed ${filledDisabled}`,
        outline:
          "border-border in-data-[slot=alert-action]:border-inherit hover:bg-muted aria-expanded:bg-muted not-data-loading:disabled:text-subtle-foreground",
        secondary: `bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] ${filledDisabled}`,
        ghost:
          "hover:bg-muted aria-expanded:bg-muted not-data-loading:disabled:text-subtle-foreground",
        destructive: `bg-destructive text-destructive-foreground hover:bg-destructive-hover ${filledDisabled}`,
        agent:
          "bg-agent-gradient text-white hover:brightness-110 not-data-loading:disabled:opacity-50",
        link: "text-link active:scale-100 underline-offset-4 hover:underline disabled:text-subtle-foreground",
      },
      size: {
        xs: "h-5 gap-1 rounded-sm px-1.5 text-2xs [&_svg:not([class*='size-'])]:size-2.5",
        sm: "h-6 gap-1.5 px-2",
        default: "h-8 gap-1.5 px-3",
        lg: "h-10 gap-2 px-4",
        "icon-xs": "size-5 rounded-sm [&_svg:not([class*='size-'])]:size-2.5",
        "icon-sm": "size-6",
        icon: "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  loading = false,
  disabled,
  children,
  ...props
}: ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    /** Shows a spinner, keeps the colours and blocks clicks while an action runs. */
    loading?: boolean;
  }) {
  return (
    <ButtonPrimitive
      data-slot="button"
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    >
      {loading && <Spinner aria-hidden />}
      {children}
    </ButtonPrimitive>
  );
}

export { Button, buttonVariants };
