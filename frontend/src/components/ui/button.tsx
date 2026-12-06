"use client"

import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { pressMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-cb font-ui text-cb-ui font-medium transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-cb-accent font-semibold text-cb-ink shadow-glow hover:bg-cb-accent/90 motion-reduce:shadow-none",
        cta:
          "bg-cb-accent font-semibold text-cb-ink shadow-cta-glow hover:bg-cb-accent/90 motion-reduce:shadow-none",
        teal:
          "bg-cb-teal font-semibold text-cb-ink shadow-teal-glow hover:bg-cb-teal/90 motion-reduce:shadow-none",
        destructive:
          "bg-cb-danger text-cb-text hover:bg-cb-danger/90",
        outline:
          "border border-cb-divider bg-cb-surface text-cb-text hover:border-cb-muted",
        secondary:
          "border border-cb-text bg-transparent text-cb-text hover:bg-cb-surface",
        ghost:
          "text-cb-text hover:bg-cb-surface",
        link: "text-cb-teal underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 px-3 text-cb-caption",
        lg: "h-11 px-8",
        icon: "h-10 w-10",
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
  ({ className, variant, size, asChild = false, style, ...props }, ref) => {
    const amber =
      variant == null || variant === "default" || variant === "cta" || variant === "teal"
    const press = pressMotion(useReducedMotion())
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size }), amber && "cb-press", className)}
        data-cb-press={amber ? "true" : undefined}
        data-press-down-ms={amber ? press.downMs : undefined}
        data-press-up-ms={amber ? press.upMs : undefined}
        style={
          amber
            ? ({
                ...style,
                ["--cb-press-scale" as string]: String(press.scale),
                ["--cb-press-down" as string]: `${press.downMs}ms`,
                ["--cb-press-up" as string]: `${press.upMs}ms`,
              } as React.CSSProperties)
            : style
        }
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
