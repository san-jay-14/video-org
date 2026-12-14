"use client"

import { useId } from "react"
import { cn } from "@/lib/utils"

type Props<T extends string> = {
  "aria-label": string
  value: T
  onValueChange: (value: T) => void
  options: { value: T; label: string }[]
  className?: string
}

/** A row of exclusive choices: native radio buttons, so the arrow keys and screen readers work without any script. */
export function Segmented<T extends string>({ options, value, onValueChange, className, ...rest }: Props<T>) {
  const name = useId()

  return (
    <div role="radiogroup" aria-label={rest["aria-label"]} className={cn("glass-surface inline-flex rounded-lg p-1", className)}>
      {options.map((option) => (
        <label key={option.value} className="group relative">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onValueChange(option.value)}
            className="peer absolute inset-0 m-0 cursor-pointer opacity-0"
          />
          <span className="block rounded-md px-3.5 py-1.5 text-sm font-medium text-muted-foreground transition-[color,background-color,filter] duration-150 group-hover:bg-foreground/8 group-hover:text-foreground peer-checked:bg-(image:--grad-brand) peer-checked:text-primary-foreground peer-checked:shadow-sm peer-checked:group-hover:text-primary-foreground peer-checked:group-hover:brightness-110 peer-focus-visible:outline-2 peer-focus-visible:outline-ring">
            {option.label}
          </span>
        </label>
      ))}
    </div>
  )
}
