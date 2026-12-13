"use client";

import { Dialog as DialogPrimitive } from "radix-ui";
import { useGlass } from "@/components/glass-context";
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from "@/components/liquid-glass/glass-dialog";
import { Button } from "@/components/ui/button";
import { useRestoreFocus } from "@/lib/restore-focus";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
};

export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel, onConfirm }: Props) {
  const glass = useGlass();
  useRestoreFocus(open);

  if (!glass) {
    // Plain, so a confirmation on the review page never starts the glass engine.
    return (
      <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/30 backdrop-blur-md" />
          <DialogPrimitive.Content
            role="alertdialog"
            className="fixed top-1/2 left-1/2 z-50 grid w-[min(28rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border bg-popover p-5 text-sm text-popover-foreground shadow-popover outline-none"
          >
            <DialogPrimitive.Title className="text-base font-semibold">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Description className="text-sm text-muted-foreground">{description}</DialogPrimitive.Description>
            <div className="mt-1 flex justify-end gap-2">
              <DialogPrimitive.Close asChild>
                <Button variant="outline">Cancel</Button>
              </DialogPrimitive.Close>
              <DialogPrimitive.Close asChild>
                <Button variant="destructive" onClick={onConfirm}>
                  {confirmLabel}
                </Button>
              </DialogPrimitive.Close>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    );
  }

  return (
    <GlassDialog alert open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent>
        <GlassDialogTitle>{title}</GlassDialogTitle>
        <GlassDialogDescription>{description}</GlassDialogDescription>
        <GlassDialogFooter>
          <GlassDialogClose>Cancel</GlassDialogClose>
          <GlassDialogClose variant="destructive" onClick={onConfirm}>
            {confirmLabel}
          </GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  );
}
