import * as React from "react"
import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "glass-surface h-10 w-full min-w-0 rounded-full px-4 py-1 text-base transition-colors outline-none placeholder:text-muted-foreground hover:bg-(--glass-fill-hover) focus:bg-(--glass-fill-hover) disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Input }
