import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-[7px] whitespace-nowrap rounded-full border border-transparent text-[13.5px] font-semibold transition-[background,box-shadow,border-color,color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--ink)] text-[var(--paper)] shadow-[0_1px_2px_rgba(27,25,23,0.25),inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-[var(--blue)] hover:text-white",
        destructive:
          "bg-[var(--surface)] border-[color-mix(in_srgb,var(--coral)_40%,var(--line))] text-[var(--coral-ink)] shadow-[var(--sh-1)] hover:bg-[var(--coral-soft)]",
        outline:
          "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] shadow-[var(--sh-1)] hover:border-[var(--line-strong)]",
        secondary:
          "bg-[var(--cream)] text-[var(--ink)] hover:bg-[var(--sand)]",
        ghost: "text-[var(--ink-2)] hover:bg-[var(--hover)] hover:text-[var(--ink)]",
        link: "text-[var(--blue-ink)] underline-offset-4 hover:underline rounded-md",
        blue: "bg-[var(--blue)] text-white shadow-[0_1px_2px_rgba(0,82,159,0.35),inset_0_1px_0_rgba(255,255,255,0.18)] hover:brightness-95",
        green:
          "bg-[var(--green)] text-white shadow-[0_1px_2px_rgba(10,107,42,0.35),inset_0_1px_0_rgba(255,255,255,0.2)] hover:brightness-95",
        /** Ações feitas com IA: borda em degradê e ícone roxo. */
        ai: "a-btn-ai",
        aiSolid: "a-btn-ai solid",
      },
      size: {
        default: "h-9 px-[15px]",
        sm: "h-[30px] px-[11px] text-[12.5px] gap-1.5 [&_svg]:size-3.5",
        lg: "h-11 px-5 text-[15px]",
        xl: "h-[52px] px-[26px] text-base",
        icon: "h-9 w-9 rounded-[10px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
