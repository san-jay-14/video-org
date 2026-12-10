"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { CollectionSummary } from "@/lib/library";
import { UploadForm } from "./upload-form";

type OpenOptions = { adId?: string };
const UploadContext = createContext<(options?: OpenOptions) => void>(() => {});

export const useUpload = () => useContext(UploadContext);

type Props = {
  collections: CollectionSummary[];
  ads: { id: string; title: string }[];
  maxMb: number;
  children: ReactNode;
};

export function UploadProvider({ collections, ads, maxMb, children }: Props) {
  const [state, setState] = useState<{ open: boolean; adId?: string }>({ open: false });
  const close = () => setState({ open: false });

  return (
    <UploadContext.Provider value={(options) => setState({ open: true, adId: options?.adId })}>
      {children}
      <Dialog open={state.open} onOpenChange={(open) => !open && close()}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>Upload</DialogTitle>
            <DialogDescription className="sr-only">Upload a video as a new ad or a new version.</DialogDescription>
          </DialogHeader>
          {state.open && (
            <UploadForm
              collections={collections}
              ads={ads}
              maxMb={maxMb}
              presetAdId={state.adId}
              onDone={close}
            />
          )}
        </DialogContent>
      </Dialog>
    </UploadContext.Provider>
  );
}

export function UploadButton({ adId, label = "Upload", variant = "default" }: { adId?: string; label?: string; variant?: "default" | "outline" }) {
  const open = useUpload();
  return (
    <Button variant={variant} onClick={() => open({ adId })}>
      <Upload data-icon="inline-start" />
      {label}
    </Button>
  );
}
