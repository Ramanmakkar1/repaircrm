import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./cn";

/**
 * Calm, readable buttons on an 8px corner.
 *
 *   sm 32px · default 40px · lg 44px · xl 48px (the counter size: Easy mode's
 *   main actions, sticky Next / Save / Pay bars) · icon 40px square.
 *
 * Use `size="xl"` instead of hand-adding `min-h-12 px-6 text-base`.
 * A finger always gets at least 44px (`pointer-coarse:min-h-11`).
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-semibold transition-[color,background-color,border-color,box-shadow,transform] duration-150 disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background active:translate-y-px motion-reduce:transition-none motion-reduce:active:translate-y-0 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-accent text-accent-foreground shadow-xs hover:bg-accent-hover active:bg-accent-hover",
        outline:
          "border border-border-strong bg-surface text-foreground shadow-xs hover:bg-surface-hover active:bg-surface-hover",
        ghost: "text-muted-foreground hover:bg-surface-hover hover:text-foreground active:bg-surface-hover",
        soft: "bg-accent-soft text-accent-soft-foreground hover:brightness-[0.96] active:brightness-[0.92]",
        destructive:
          "bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive-hover active:bg-destructive-hover",
      },
      // `pointer-coarse:min-h-*`: a finger gets a 44px target on phones and
      // counter tablets. A MINIMUM, because tailwind-merge does not see a
      // caller's `h-14` as overriding a variant-prefixed height.
      size: {
        default: "h-10 px-4 text-[14px] pointer-coarse:min-h-11 [&_svg]:size-4",
        sm: "h-8 px-3 text-label pointer-coarse:min-h-11 [&_svg]:size-[15px]",
        lg: "h-10 px-4 text-[14px] pointer-coarse:h-11 pointer-coarse:px-5 pointer-coarse:text-body [&_svg]:size-4 pointer-coarse:[&_svg]:size-[18px]",
        xl: "h-10 px-4 text-[14px] pointer-coarse:h-12 pointer-coarse:px-6 pointer-coarse:text-body [&_svg]:size-4 pointer-coarse:[&_svg]:size-5",
        icon: "h-10 w-10 shrink-0 pointer-coarse:min-h-11 pointer-coarse:min-w-11 [&_svg]:size-[18px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        data-slot="button"
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { buttonVariants };
