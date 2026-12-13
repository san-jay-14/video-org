"use client"

import { Select as SelectPrimitive } from "radix-ui"
import { CheckIcon, ChevronDownIcon } from "lucide-react"
import { cn } from "@/lib/utils"

type Props = {
  label: string
  options: { value: string; label: string; disabled?: boolean }[]
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  /** Width as an important class, for example `w-24!`; the select fills its container by default. */
  className?: string
}

export function Select({ label, options, value, onValueChange, placeholder, className }: Props) {
  return (
    <SelectPrimitive.Root value={value} onValueChange={onValueChange}>
      <SelectPrimitive.Trigger
        aria-label={label}
        className={cn(
          "glass-surface flex h-10 w-full items-center justify-between gap-2 rounded-lg px-3.5 text-sm font-medium whitespace-nowrap transition-[background-color,border-color] duration-150 outline-none hover:border-hover hover:bg-(--glass-fill-hover) data-[state=open]:border-ring data-[state=open]:bg-(--glass-fill-hover)",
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
          className="glass-panel z-50 min-w-(--radix-select-trigger-width) overflow-hidden rounded-xl p-1.5 text-popover-foreground"
        >
          <SelectPrimitive.Viewport>
            {options.map((o) => (
              <SelectPrimitive.Item
                key={o.value}
                value={o.value}
                disabled={o.disabled}
                className="relative flex h-9 cursor-pointer items-center rounded-md pr-8 pl-3 text-sm outline-none select-none data-disabled:opacity-50 data-highlighted:bg-foreground/8 data-highlighted:text-hover"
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
