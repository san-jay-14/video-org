"use client";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

export function FrameLightbox({ url, onClose }: { url: string | null; onClose: () => void }) {
  return (
    <Dialog open={url !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[min(90vw,1100px)]! gap-0! p-2!">
        <DialogTitle className="sr-only">Frame</DialogTitle>
        <DialogDescription className="sr-only">The video frame this note was written on.</DialogDescription>
        {url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="Frame at the time of the note" className="max-h-[80vh] w-full rounded-sm object-contain" />
        )}
      </DialogContent>
    </Dialog>
  );
}
