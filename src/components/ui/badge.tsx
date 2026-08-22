import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide transition-colors focus:outline-none",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-forest-800 text-paper-100",
        secondary:
          "border-transparent bg-paper-200 text-forest-700",
        outline: "border-forest-900/20 text-forest-700",
        moss: "border-transparent bg-moss-500/18 text-moss-600",
        ember: "border-transparent bg-ember-500/16 text-ember-600",
        clay: "border-transparent bg-clay-500/16 text-clay-600",
        destructive:
          "border-transparent bg-destructive/15 text-destructive",
        stone: "border-transparent bg-stone-500/18 text-stone-600",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
