"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent text-sm font-medium whitespace-nowrap transition-[background-color,color,box-shadow,transform,border-color] duration-150 ease-(--ease-out-soft) outline-none select-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // Filled with the pink to mauve gradient; hovering brightens it and adds a glow.
        default:
          "bg-(image:--grad-brand) font-semibold text-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_1px_2px_rgba(0,0,0,0.3),0_8px_22px_-10px_rgba(217,139,166,0.7)] hover:brightness-110 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_1px_2px_rgba(0,0,0,0.3),0_10px_28px_-8px_rgba(240,182,196,0.85)]",
        // The same gradient as an outline.
        outline: "btn-outline text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.3)] hover:btn-outline-hover hover:text-brand-ink",
        secondary:
          "border-violet/50 bg-violet-subtle text-violet-ink hover:border-violet hover:bg-violet/30 hover:text-foreground",
        destructive:
          "bg-destructive text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_1px_2px_rgba(0,0,0,0.14)] hover:bg-destructive/90",
        ghost: "hover:bg-foreground/8 hover:text-brand-ink aria-expanded:bg-foreground/8 aria-expanded:text-foreground",
        link: "text-brand-ink underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 gap-1.5 px-4",
        xs: "h-7 gap-1 rounded-md px-2.5 text-xs",
        sm: "h-8 gap-1 px-3 text-[0.8rem]",
        lg: "h-10 gap-1.5 px-5",
        icon: "size-9",
        "icon-xs": "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"
  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
}

export { Button, buttonVariants }
