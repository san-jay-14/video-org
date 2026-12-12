"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { CollectionSummary } from "@/lib/library";
import { UploadForm } from "./upload-form";

type Props = {
  open: boolean;
  adId?: string;
  collections: CollectionSummary[];
  ads: { id: string; title: string }[];
  maxMb: number;
  onClose: () => void;
};

export function UploadDialog({ open, adId, collections, ads, maxMb, onClose }: Props) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="w-[min(34rem,calc(100%-2rem))]!">
        <DialogHeader>
          <DialogTitle>Upload</DialogTitle>
          <DialogDescription className="sr-only">Upload a video as a new ad or a new version.</DialogDescription>
        </DialogHeader>
        {open && (
          <div className="-mx-1 min-h-0 overflow-y-auto px-1 py-1">
            <UploadForm
              collections={collections}
              ads={ads}
              maxMb={maxMb}
              presetAdId={adId}
              onDone={onClose}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
