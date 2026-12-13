import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "glass-surface flex field-sizing-content min-h-16 w-full rounded-lg px-3.5 py-2.5 text-base transition-[background-color,border-color] duration-150 outline-none placeholder:text-muted-foreground hover:border-border-strong focus:bg-(--glass-fill-hover) disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
