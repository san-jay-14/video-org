"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import { useGlass } from "@/components/glass-context"
import { cn } from "@/lib/utils"

type Props = Omit<React.ComponentProps<"input">, "size" | "value" | "defaultValue" | "onChange"> & {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** 32 or 40 px tall; glass fields only. */
  fieldSize?: "sm" | "md"
}

// Loaded on demand: pages with glass off never download the glass engine.
const GlassInputField = dynamic(() => import("./glass-input-field"))

function Input({ className, fieldSize = "md", onValueChange, ...props }: Props) {
  const glass = useGlass()
  if (glass) return <GlassInputField fieldSize={fieldSize} className={className} onValueChange={onValueChange} {...props} />
  return (
    <input
      onChange={(event) => onValueChange?.(event.target.value)}
      data-slot="input"
      className={cn(
        "h-10 w-full min-w-0 rounded-xl border border-input bg-card px-3.5 py-1 text-base transition-colors outline-none placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Input }
