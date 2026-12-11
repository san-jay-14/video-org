"use client";

import { useState } from "react";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatTimecode } from "@/lib/timecode";
import { MentionTextarea } from "./mention-textarea";

/** time and frame are null for a general note; pinning one to the video fills both. */
export type Draft = {
  key: number;
  time: number | null;
  frame: Promise<Blob> | null;
  previewUrl: string | null;
};

type Props = {
  draft: Draft | null;
  onStart: () => void;
  onPin: () => void;
  onCancel: () => void;
  onSubmit: (body: string) => void;
};

export function Composer({ draft, onStart, onPin, onCancel, onSubmit }: Props) {
  if (!draft) {
    return (
      <div className="border-t p-3">
        <button
          type="button"
          onClick={onStart}
          className="h-9 w-full rounded-md border bg-background px-3 text-left text-sm text-muted-foreground hover:border-border-strong"
        >
          Add a note
        </button>
      </div>
    );
  }
  return <ActiveComposer key={draft.key} draft={draft} onPin={onPin} onCancel={onCancel} onSubmit={onSubmit} />;
}

const TEXTAREA_ID = "composer-note";

function ActiveComposer({
  draft,
  onPin,
  onCancel,
  onSubmit,
}: {
  draft: Draft;
  onPin: () => void;
  onCancel: () => void;
  onSubmit: (body: string) => void;
}) {
  const [body, setBody] = useState("");
  const send = () => body.trim() && onSubmit(body.trim());
  const pinned = draft.time !== null;

  return (
    <div className="flex flex-col gap-3 border-t p-3">
      {pinned && (
        <div className="flex gap-3">
          <div className="aspect-video w-24 shrink-0 overflow-hidden rounded-sm border bg-subtle">
            {draft.previewUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={draft.previewUrl} alt="Frame captured for this note" className="size-full object-cover" />
            )}
          </div>
          <div>
            <span className="rounded-sm bg-brand-subtle px-1.5 py-0.5 text-xs font-medium tabular-nums text-brand">
              {formatTimecode(draft.time!)}
            </span>
            <p className="mt-1 text-xs text-muted-foreground">The frame and time are locked.</p>
          </div>
        </div>
      )}
      <MentionTextarea
        id={TEXTAREA_ID}
        autoFocus
        aria-label="Note"
        placeholder={pinned ? "Add a note at this frame. Type @ to mention someone." : "Add a note. Type @ to mention someone."}
        rows={3}
        value={body}
        onValueChange={setBody}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            send();
          } else if (event.key === "Escape") {
            onCancel();
          }
        }}
      />
      <div className="flex items-center justify-end gap-2">
        {!pinned && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              onPin();
              // The button took focus; hand it back so typing carries on.
              requestAnimationFrame(() => document.getElementById(TEXTAREA_ID)?.focus());
            }}
          >
            <Camera data-icon="inline-start" />
            Attach frame
          </Button>
        )}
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
