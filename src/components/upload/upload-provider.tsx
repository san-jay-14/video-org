"use client";

import dynamic from "next/dynamic";
import { createContext, useContext, useState, type ReactNode } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CollectionSummary } from "@/lib/library";


const UploadDialog = dynamic(() => import("./upload-dialog").then((m) => m.UploadDialog));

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
  // The dialog is glass; its code loads the first time it is wanted, not with every page.
  const [loaded, setLoaded] = useState(false);
  const close = () => setState({ open: false });

  return (
    <UploadContext.Provider value={(options) => {
        setLoaded(true);
        setState({ open: true, adId: options?.adId });
      }}>
      {children}
      {loaded && (
        <UploadDialog
          open={state.open}
          adId={state.adId}
          collections={collections}
          ads={ads}
          maxMb={maxMb}
          onClose={close}
        />
      )}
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
