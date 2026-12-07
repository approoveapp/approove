import * as React from "react"

import { cn } from "@/lib/utils"

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--ink)] shadow-[var(--sh-1)] transition-[border-color,box-shadow] file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-[var(--faint)] focus-visible:outline-none focus-visible:border-[var(--blue)] focus-visible:shadow-[0_0_0_3px_color-mix(in_srgb,var(--blue)_18%,transparent)] disabled:cursor-not-allowed disabled:opacity-50 read-only:bg-[var(--surface-2)] md:text-sm",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
