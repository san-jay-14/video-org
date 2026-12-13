"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-[background-color,color,box-shadow,transform,border-color] duration-150 ease-(--ease-out-soft) outline-none select-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // Orange is the action colour; hovering turns it yellow. Both carry dark text.
        default:
          "bg-brand font-semibold text-neutral-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_1px_2px_rgba(0,0,0,0.25),0_6px_16px_-6px_rgba(255,87,34,0.55)] hover:bg-brand-hover hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_1px_2px_rgba(0,0,0,0.25),0_6px_16px_-6px_rgba(255,235,59,0.5)]",
        outline:
          "border-(--glass-edge) bg-(--glass-fill) shadow-[inset_0_1px_0_var(--glass-shine),var(--glass-drop)] hover:border-hover hover:bg-(--glass-fill-hover)",
        // Purple is the second voice: the AI export and anything that speaks for the team.
        secondary:
          "bg-violet text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_1px_2px_rgba(0,0,0,0.25)] hover:bg-brand-hover hover:text-neutral-900",
        destructive:
          "bg-destructive text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_1px_2px_rgba(0,0,0,0.14)] hover:bg-destructive/90",
        ghost: "hover:bg-foreground/8 hover:text-hover aria-expanded:bg-foreground/8 aria-expanded:text-foreground",
        link: "text-brand-ink underline-offset-4 hover:text-hover hover:underline",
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
