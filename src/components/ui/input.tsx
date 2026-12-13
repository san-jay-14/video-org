import * as React from "react"
import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "glass-surface h-10 w-full min-w-0 rounded-lg px-3.5 py-1 text-base transition-[background-color,border-color,box-shadow] duration-150 outline-none placeholder:text-muted-foreground hover:border-border-strong focus:bg-(--glass-fill-hover) focus:border-ring disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Input }
