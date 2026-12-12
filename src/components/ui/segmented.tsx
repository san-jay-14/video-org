"use client"

import { useId } from "react"
import { GlassTabs } from "@/components/liquid-glass"
import { useGlass } from "@/components/glass-context"
import { cn } from "@/lib/utils"

type Props<T extends string> = {
  "aria-label": string
  value: T
  onValueChange: (value: T) => void
  options: { value: T; label: string }[]
  className?: string
}

/** A row of exclusive choices. Plain where glass is off, so the review page never starts the glass engine. */
export function Segmented<T extends string>({ options, value, onValueChange, className, ...rest }: Props<T>) {
  const glass = useGlass()
  const name = useId()

  if (glass) return <GlassTabs options={options} value={value} onValueChange={onValueChange} className={className} {...rest} />

  return (
    <div role="radiogroup" aria-label={rest["aria-label"]} className={cn("inline-flex rounded-full bg-subtle p-1", className)}>
      {options.map((option) => (
        <label key={option.value} className="relative">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onValueChange(option.value)}
            className="peer absolute inset-0 m-0 cursor-pointer opacity-0"
          />
          <span className="block rounded-full px-4 py-1.5 text-sm font-medium text-muted-foreground peer-checked:bg-card peer-checked:text-foreground peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-ring">
            {option.label}
          </span>
        </label>
      ))}
    </div>
  )
}
