"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useRestoreFocus } from "@/lib/restore-focus"
import { cn } from "@/lib/utils"

type DialogProps = { open?: boolean; onOpenChange?: (open: boolean) => void; children?: React.ReactNode }

function Dialog(props: DialogProps) {
  useRestoreFocus(props.open ?? false)
  return <DialogPrimitive.Root {...props} />
}

/** The pane is 28rem wide; pass a `w-[...]` class for more. It does not scroll: scroll inside it. */
function DialogContent({ className, children }: { className?: string; children?: React.ReactNode }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/30 backdrop-blur-md" />
      <DialogPrimitive.Content
        className={cn(
          "glass-panel fixed top-1/2 left-1/2 z-50 grid w-[min(28rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-3xl p-6 text-sm text-popover-foreground outline-none",
          className
        )}
      >
        {children}
        <DialogPrimitive.Close asChild>
          <Button variant="ghost" size="icon-sm" className="absolute top-3 right-3">
            <XIcon />
            <span className="sr-only">Close</span>
          </Button>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="dialog-header" className={cn("flex flex-col gap-2", className)} {...props} />
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn("mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end", className)}
      {...props}
    />
  )
}

type TextProps = { className?: string; children?: React.ReactNode }

function DialogTitle({ className, children }: TextProps) {
  return <DialogPrimitive.Title className={cn("text-base font-semibold", className)}>{children}</DialogPrimitive.Title>
}

function DialogDescription({ className, children }: TextProps) {
  return (
    <DialogPrimitive.Description className={cn("text-sm text-muted-foreground", className)}>
      {children}
    </DialogPrimitive.Description>
  )
}

export {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
}
