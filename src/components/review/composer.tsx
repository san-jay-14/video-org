"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatTimecode } from "@/lib/timecode";

export type Draft = {
  key: number;
  time: number;
  frame: Promise<Blob> | null;
  previewUrl: string | null;
};

type Props = {
  draft: Draft | null;
  onStart: () => void;
  onCancel: () => void;
  onSubmit: (body: string) => void;
};

export function Composer({ draft, onStart, onCancel, onSubmit }: Props) {
  if (!draft) {
    return (
      <div className="border-t p-3">
        <button
          type="button"
          onClick={onStart}
          className="h-9 w-full rounded-md border bg-background px-3 text-left text-sm text-muted-foreground hover:border-border-strong"
        >
          Add a note at the current time
        </button>
      </div>
    );
  }
  return <ActiveComposer key={draft.key} draft={draft} onCancel={onCancel} onSubmit={onSubmit} />;
}

function ActiveComposer({ draft, onCancel, onSubmit }: { draft: Draft; onCancel: () => void; onSubmit: (body: string) => void }) {
  const [body, setBody] = useState("");
  const send = () => body.trim() && onSubmit(body.trim());

  return (
    <div className="flex flex-col gap-3 border-t p-3">
      <div className="flex gap-3">
        <div className="aspect-video w-24 shrink-0 overflow-hidden rounded-sm border bg-subtle">
          {draft.previewUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={draft.previewUrl} alt="Frame captured for this note" className="size-full object-cover" />
          )}
        </div>
        <div>
          <span className="rounded-sm bg-brand-subtle px-1.5 py-0.5 text-xs font-medium tabular-nums text-brand">
            {formatTimecode(draft.time)}
          </span>
          <p className="mt-1 text-xs text-muted-foreground">The frame and time are locked.</p>
        </div>
      </div>
      <Textarea
        autoFocus
        aria-label="Note"
        placeholder="Add a note at the current time"
        rows={3}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            send();
          } else if (event.key === "Escape") {
            onCancel();
          }
        }}
      />
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button disabled={!body.trim()} onClick={send}>
          Send
        </Button>
      </div>
    </div>
  );
}
