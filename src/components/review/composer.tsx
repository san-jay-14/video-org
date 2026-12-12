"use client";

import { useEffect, useState } from "react";
import { Camera, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatTimecode } from "@/lib/timecode";
import { MentionTextarea } from "./mention-textarea";

/** The frame a note is pinned to: the time it was taken at and its picture. */
export type Attachment = {
  time: number;
  frame: Promise<Blob> | null;
  previewUrl: string | null;
};

type Props = {
  attachment: Attachment | null;
  onAttach: () => void;
  onDetach: () => void;
  onSubmit: (body: string) => void;
};

const TEXTAREA_ID = "composer-note";

export function Composer({ attachment, onAttach, onDetach, onSubmit }: Props) {
  const [body, setBody] = useState("");
  const attached = attachment !== null;

  // Pressing C pins a frame from outside the field; carry on typing in it.
  useEffect(() => {
    if (attached) document.getElementById(TEXTAREA_ID)?.focus();
  }, [attached]);

  function send() {
    const text = body.trim();
    if (!text) return;
    onSubmit(text);
    setBody("");
  }

  return (
    <div className="flex flex-col gap-3 border-t p-3">
      {attachment && (
        <div className="flex items-center gap-3">
          <div className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-sm border bg-subtle">
            {attachment.previewUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={attachment.previewUrl} alt="Frame captured for this note" className="size-full object-cover" />
            )}
            <button
              type="button"
              onClick={onDetach}
              aria-label="Remove frame"
              className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-foreground/70 text-background hover:bg-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3" />
            </button>
          </div>
          <div>
            <span className="rounded-sm bg-brand-subtle px-1.5 py-0.5 text-xs font-medium tabular-nums text-brand-ink">
              {formatTimecode(attachment.time)}
            </span>
            <p className="mt-1 text-xs text-muted-foreground">The frame and time are locked.</p>
          </div>
        </div>
      )}
      <MentionTextarea
        id={TEXTAREA_ID}
        aria-label="Note"
        placeholder={attached ? "Add a note at this frame. Type @ to mention someone." : "Add a note. Type @ to mention someone."}
        rows={3}
        value={body}
        onValueChange={setBody}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            send();
          } else if (event.key === "Escape" && attached) {
            onDetach();
          }
        }}
      />
      <div className="flex items-center justify-end gap-2">
        {!attached && (
          <Button variant="ghost" className="mr-auto" onClick={onAttach}>
            <Camera data-icon="inline-start" />
            Attach frame
          </Button>
        )}
        <Button disabled={!body.trim()} onClick={send}>
          Send
        </Button>
      </div>
    </div>
  );
}
