"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"
import dynamic from "next/dynamic"
import type { GlassButtonSize } from "@/components/liquid-glass/glass-button"
import { useGlass } from "@/components/glass-context"

// Loaded on demand: pages with glass off never download the glass engine.
const GlassButton = dynamic(() => import("@/components/liquid-glass/glass-button").then((m) => m.GlassButton))

/** Ghost and link buttons, every icon button, and every button where glass is off, are plain. */
const plainVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-md border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-colors outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        ghost: "hover:bg-foreground/8 hover:text-foreground aria-expanded:bg-foreground/8 aria-expanded:text-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        default: "bg-brand text-white shadow-sm hover:bg-brand-hover dark:text-neutral-950",
        outline: "border-border-strong bg-card backdrop-blur-sm hover:bg-foreground/6",
        secondary: "bg-foreground/6 hover:bg-foreground/10",
        destructive: "bg-destructive text-white shadow-sm hover:bg-destructive/90",
      },
      size: {
        default: "h-9 gap-1.5 rounded-xl px-3.5",
        xs: "h-7 gap-1 rounded-lg px-2 text-xs",
        sm: "h-8 gap-1 rounded-lg px-2.5 text-[0.8rem]",
        lg: "h-10 gap-1.5 rounded-xl px-4",
        icon: "size-9",
        "icon-xs": "size-6 rounded-sm [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
)

type Variant = "default" | "outline" | "secondary" | "destructive" | "ghost" | "link"
type Size = NonNullable<VariantProps<typeof plainVariants>["size"]>

/** Tinted glass takes its colour from the button's own background class. */
const glassColour: Record<"default" | "outline" | "secondary" | "destructive", string> = {
  default: "bg-brand text-white dark:text-neutral-950",
  destructive: "bg-destructive text-white",
  outline: "bg-white text-foreground dark:bg-[#252b3a] dark:text-white",
  secondary: "bg-white/70 text-foreground dark:bg-[#1c2230] dark:text-white",
}

const glassSize: Partial<Record<Size, GlassButtonSize>> = { default: "sm", xs: "sm", sm: "sm", lg: "md" }

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: Omit<React.ComponentProps<"button">, "color"> & {
  variant?: Variant
  size?: Size
  asChild?: boolean
}) {
  const glass = useGlass()
  if (glass && variant !== "ghost" && variant !== "link" && glassSize[size]) {
    return (
      <GlassButton
        data-slot="button"
        data-variant={variant}
        data-size={size}
        material="tinted"
        size={glassSize[size]}
        asChild={asChild}
        className={cn(glassColour[variant], className)}
        {...(props as React.ComponentProps<typeof GlassButton>)}
      />
    )
  }
  const Comp = asChild ? Slot.Root : "button"
  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(plainVariants({ variant, size }), className)}
      {...props}
    />
  )
}

export { Button }
