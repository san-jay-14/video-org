"use client"

import { Select as SelectPrimitive } from "radix-ui"
import { CheckIcon, ChevronDownIcon } from "lucide-react"
import dynamic from "next/dynamic"
import type { GlassSelectOption } from "@/components/liquid-glass/glass-select"
import { useGlass } from "@/components/glass-context"
import { cn } from "@/lib/utils"

// Loaded on demand: pages with glass off never download the glass engine.
const GlassSelect = dynamic(() => import("@/components/liquid-glass/glass-select").then((m) => m.GlassSelect))

type Props = {
  label: string
  /** Keeps the label for screen readers only, for a select that sits in a toolbar. */
  hideLabel?: boolean
  options: GlassSelectOption[]
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  /** Width as an important class, for example `w-24!`; the select fills its container by default. */
  className?: string
}

export function Select({ label, hideLabel, options, value, onValueChange, placeholder, className }: Props) {
  if (!useGlass()) return <PlainSelect label={label} options={options} value={value} onValueChange={onValueChange} placeholder={placeholder} className={className} />
  return (
    <GlassSelect
      label={label}
      options={options}
      value={value || null}
      placeholder={placeholder}
      onValueChange={(next) => next !== null && onValueChange(next)}
      className={cn(className ?? "w-full!", hideLabel && "[&>:first-child]:sr-only")}
    />
  )
}

/** The same select without glass, for pages where the glass would cost too much. */
function PlainSelect({ label, options, value, onValueChange, placeholder, className }: Omit<Props, "hideLabel">) {
  return (
    <SelectPrimitive.Root value={value} onValueChange={onValueChange}>
      <SelectPrimitive.Trigger
        aria-label={label}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-input bg-card px-3.5 text-sm font-medium whitespace-nowrap backdrop-blur-sm transition-colors outline-none hover:bg-foreground/6 data-[state=open]:bg-foreground/6",
          className
        )}
      >
        <SelectPrimitive.Value placeholder={placeholder} />
        <SelectPrimitive.Icon asChild>
          <ChevronDownIcon className="size-4 text-muted-foreground" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          align="start"
          className="z-50 min-w-(--radix-select-trigger-width) overflow-hidden rounded-2xl border bg-popover/80 p-1.5 text-popover-foreground shadow-popover backdrop-blur-xl backdrop-saturate-150"
        >
          <SelectPrimitive.Viewport>
            {options.map((o) => (
              <SelectPrimitive.Item
                key={o.value}
                value={o.value}
                disabled={o.disabled}
                className="relative flex h-9 cursor-pointer items-center rounded-xl pr-8 pl-3 text-sm outline-none select-none data-disabled:opacity-50 data-highlighted:bg-foreground/8"
              >
                <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="absolute right-3">
                  <CheckIcon className="size-4" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}
