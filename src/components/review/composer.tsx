"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Camera, PencilLine, RotateCcw, SendHorizontal, X } from "lucide-react";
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
  versionId: string;
  attachment: Attachment | null;
  onAttach: () => void;
  onDetach: () => void;
  onRetake: () => void;
  onAnnotate: () => void;
  onSubmit: (body: string) => void;
  /** Called on every change to the text, so the page can announce typing or pause the video. */
  onInput: () => void;
  onSent: () => void;
  typing: string;
  pauseOnType: boolean;
  onPauseOnTypeChange: (value: boolean) => void;
};

const TEXTAREA_ID = "composer-note";
const PHRASES = ["Text is cut off", "Audio is too loud", "Audio is too quiet", "Cut this shorter", "Change the colour", "Looks great"];

const draftKey = (versionId: string) => `draft:${versionId}`;

const never = () => () => {};

/** Reads the saved draft after hydration, so the server render and the first client render agree. */
export function Composer(props: Props) {
  const saved = useSyncExternalStore(never, () => localStorage.getItem(draftKey(props.versionId)) ?? "", () => null);
  return <ComposerBody key={saved === null ? "server" : props.versionId} initial={saved ?? ""} {...props} />;
}

function ComposerBody({
  initial,
  versionId,
  attachment,
  onAttach,
  onDetach,
  onRetake,
  onAnnotate,
  onSubmit,
  onInput,
  onSent,
  typing,
  pauseOnType,
  onPauseOnTypeChange,
}: Props & { initial: string }) {
  const [body, setBody] = useState(initial);
  const attached = attachment !== null;

  // An unsent note survives a reload or a closed tab, per version.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (body) localStorage.setItem(draftKey(versionId), body);
      else localStorage.removeItem(draftKey(versionId));
    }, 300);
    return () => clearTimeout(timer);
  }, [body, versionId]);

  // Pressing C pins a frame from outside the field; carry on typing in it.
  useEffect(() => {
    if (attached) document.getElementById(TEXTAREA_ID)?.focus();
  }, [attached]);

  function change(value: string) {
    setBody(value);
    onInput();
  }

  function send() {
    const text = body.trim();
    if (!text) return;
    onSubmit(text);
    setBody("");
    localStorage.removeItem(draftKey(versionId));
    onSent();
  }

  function insert(phrase: string) {
    change(body ? `${body.trimEnd()} ${phrase}. ` : `${phrase}. `);
    document.getElementById(TEXTAREA_ID)?.focus();
  }

  return (
    <div className="flex flex-col gap-2.5 border-t p-3">
      {attachment && (
        <div className="flex items-start gap-3 rounded-lg border bg-subtle p-2">
          <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-md border bg-black">
            {attachment.previewUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={attachment.previewUrl} alt="Frame captured for this note" className="size-full object-cover" />
            )}
            <button
              type="button"
              onClick={onDetach}
              aria-label="Remove frame"
              className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-brand-hover hover:text-black"
            >
              <X className="size-3" />
            </button>
          </div>
          <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
            <span className="rounded-md bg-brand-subtle px-1.5 py-0.5 text-xs font-semibold tabular-nums text-brand-ink">
              {formatTimecode(attachment.time)}
            </span>
            <p className="text-xs text-muted-foreground">The frame and time are locked.</p>
            <div className="-ml-2 flex gap-0.5">
              <Button variant="ghost" size="xs" disabled={!attachment.previewUrl} onClick={onAnnotate}>
                <PencilLine data-icon="inline-start" />
                Mark up
              </Button>
              <Button variant="ghost" size="xs" onClick={onRetake}>
                <RotateCcw data-icon="inline-start" />
                Retake
              </Button>
            </div>
          </div>
        </div>
      )}

      {!body && (
        <div role="group" aria-label="Quick notes" className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {PHRASES.map((phrase) => (
            <button
              key={phrase}
              type="button"
              onClick={() => insert(phrase)}
              className="shrink-0 rounded-full border bg-subtle px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors duration-150 hover:border-hover hover:text-hover"
            >
              {phrase}
            </button>
          ))}
        </div>
      )}

      <MentionTextarea
        id={TEXTAREA_ID}
        aria-label="Note"
        placeholder={attached ? "Note at this frame. Enter to send." : "Add a note. @ mentions, # tags. Enter to send."}
        rows={2}
        value={body}
        onValueChange={change}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            send();
          } else if (event.key === "Escape") {
            if (attached) onDetach();
            else (event.target as HTMLElement).blur();
          }
        }}
      />

      <div aria-live="polite" className={typing ? "flex items-center gap-2 text-xs text-violet-ink" : "sr-only"}>
        {typing && <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-violet-ink" />}
        {typing}
      </div>

      <div className="flex items-center gap-2">
        {!attached && (
          <Button variant="ghost" onClick={onAttach}>
            <Camera data-icon="inline-start" />
            Attach frame
          </Button>
        )}
        <label className={"mr-auto flex cursor-pointer items-center gap-2 text-xs text-muted-foreground transition-colors hover:text-hover"}>
          <input
            type="checkbox"
            checked={pauseOnType}
            onChange={(event) => onPauseOnTypeChange(event.target.checked)}
            className="size-3.5 accent-[var(--brand)]"
          />
          Pause while typing
        </label>
        <Button disabled={!body.trim()} onClick={send}>
          <SendHorizontal data-icon="inline-start" />
          Send
        </Button>
      </div>
    </div>
  );
}
