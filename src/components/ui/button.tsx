import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium tracking-tight transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45 active:scale-[.97] [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-forest-800 text-paper-50 shadow-soft hover:bg-forest-700 hover:shadow-lift",
        ember:
          "bg-ember-500 text-paper-50 shadow-soft hover:bg-ember-600 hover:shadow-lift",
        moss: "bg-moss-500 text-forest-950 shadow-soft hover:bg-moss-400",
        destructive:
          "bg-destructive text-destructive-foreground shadow-soft hover:brightness-95",
        outline:
          "border border-forest-800/25 bg-transparent text-forest-800 hover:border-forest-800/60 hover:bg-forest-800/[.04]",
        secondary:
          "bg-paper-200 text-forest-800 hover:bg-paper-300 shadow-inset",
        ghost: "text-forest-800 hover:bg-forest-800/[.06]",
        glass:
          "glass text-forest-900 shadow-soft hover:bg-paper-50/90 hover:shadow-lift",
        dark: "glass-dark text-paper-100 hover:bg-forest-950/80",
        link: "text-forest-700 underline-offset-4 decoration-ember-500/60 hover:underline rounded-none",
      },
      size: {
        default: "h-11 px-6",
        sm: "h-9 px-4 text-[13px]",
        xs: "h-8 px-3 text-xs",
        lg: "h-14 px-9 text-base",
        icon: "h-11 w-11",
        "icon-sm": "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
