import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-1 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-primary-hover",
        ink: "bg-ink text-ink-foreground hover:bg-ink/90",
        secondary:
          "bg-surface text-text-primary border border-border hover:bg-surface-elevated",
        subtle:
          "bg-olive-soft text-text-primary border border-primary/15 hover:bg-olive-soft/80",
        oak:
          "bg-oak-subtle text-text-primary border border-oak/35 hover:bg-oak/20",
        ghost:
          "text-text-secondary hover:bg-surface-elevated hover:text-text-primary",
        danger:
          "bg-danger text-white hover:bg-danger/90",
      },
      size: {
        sm: "min-h-[40px] sm:min-h-0 h-10 sm:h-8 px-3 text-xs",
        md: "min-h-[44px] sm:min-h-0 h-11 sm:h-9 px-4",
        lg: "min-h-[44px] sm:min-h-0 h-11 sm:h-10 px-5",
        pill: "h-11 px-5 rounded-full text-[13px]",
        "pill-sm": "min-h-[40px] sm:min-h-0 h-10 sm:h-9 px-4 rounded-full text-xs",
        icon: "h-11 w-11 sm:h-9 sm:w-9",
        "icon-pill": "h-11 w-11 sm:h-9 sm:w-9 rounded-full",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  ),
);
Button.displayName = "Button";
