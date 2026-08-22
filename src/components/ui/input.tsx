import * as React from "react"

import { cn } from "@/lib/utils"

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-11 w-full rounded-xl border border-forest-900/15 bg-paper-50 px-4 py-2 text-sm text-forest-900 transition-colors placeholder:text-stone-500/80 focus-visible:border-moss-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500/25 disabled:cursor-not-allowed disabled:opacity-50 file:border-0 file:bg-transparent file:text-sm file:font-medium",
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
