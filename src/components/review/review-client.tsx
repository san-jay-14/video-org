"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { UploadButton } from "@/components/upload/upload-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { captureFrame } from "@/lib/capture-frame";
import { selectThreads, type Comment } from "@/lib/comments-reducer";
import { updateAd } from "@/lib/update-ad";
import { STATUSES, isStatus, type AdStatus } from "@/lib/status";
import { toast } from "sonner";
import type { CommentActions } from "./comment-item";
import { ExportDialog } from "./export-dialog";
import { CommentsPanel, type Filter } from "./comments-panel";
import type { Draft } from "./composer";
import { PeopleProvider, type People } from "./people";
import { Player, type Marker, type PlayerHandle } from "./player";
import { useComments } from "./use-comments";

type Props = {
  ad: { id: string; title: string; status: AdStatus; collection: { id: string; name: string } | null };
  versions: { id: string; number: number }[];
  version: { id: string; number: number; videoUrl: string; durationSec: number };
  initialComments: Comment[];
  me: { id: string; name: string };
  names: Record<string, string>;
  start: { t: number | null; c: string | null };
};

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

export function ReviewClient({ ad, versions, version, initialComments, me, names, start }: Props) {
  const router = useRouter();
  const player = useRef<PlayerHandle>(null);
  const { comments, add, retry, update, remove } = useComments(version.id, initialComments, me, names);

  const deepLinked = start.c ? initialComments.find((c) => c.id === start.c) : undefined;
  const deepTarget = deepLinked?.parentId ?? deepLinked?.id ?? null;
  const [filter, setFilter] = useState<Filter>(() =>
    deepTarget && initialComments.find((c) => c.id === deepTarget)?.resolved ? "all" : "open",
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(deepTarget);
  const [draft, setDraft] = useState<Draft | null>(null);
  const draftRef = useRef<Draft | null>(null);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState(ad.status);

  async function changeStatus(next: AdStatus) {
    const previous = status;
    setStatus(next);
    const problem = await updateAd(ad.id, { status: next });
    if (problem) {
      setStatus(previous);
      toast.error(problem);
      return;
    }
    router.refresh();
  }

  const threads = useMemo(() => selectThreads(comments), [comments]);
  const markers = useMemo<Marker[]>(
    () =>
      threads
        .filter((t) => !t.comment.resolved && t.comment.timestampSec !== null)
        .map((t) => ({ id: t.comment.id, time: t.comment.timestampSec!, label: t.comment.body.slice(0, 60) })),
    [threads],
  );

  // A deep link starts at ?t, or at the linked comment's own time.
  const startAt = start.t ?? (deepLinked && deepLinked.parentId === null ? deepLinked.timestampSec : null);

  const people = useMemo<People>(() => {
    const entries = Object.entries(names).sort(([, a], [, b]) => a.localeCompare(b));
    return { all: entries.map(([, name]) => name), others: entries.filter(([id]) => id !== me.id).map(([, name]) => name) };
  }, [names, me.id]);

  const onActiveChange = useCallback((id: string | null) => {
    setActiveId(id);
    // Playback moving on ends a deep-link or marker highlight.
    if (!player.current?.getVideo()?.paused) setFocusId(null);
  }, []);

  const exportDetails = useMemo(
    () => ({ title: ad.title, version: version.number, status, durationSec: version.durationSec }),
    [ad.title, version.number, status, version.durationSec],
  );

  const onMarkerClick = useCallback((id: string) => setFocusId(id), []);

  useEffect(() => {
    if (focusId) document.getElementById(`comment-${focusId}`)?.scrollIntoView({ block: "nearest" });
  }, [focusId]);

  const updateDraft = (next: Draft | null) => {
    draftRef.current = next;
    setDraft(next);
  };

  /** A general note: no time, no frame, and the video keeps playing. */
  const startDraft = useCallback(() => {
    if (!draftRef.current) updateDraft({ key: Date.now(), time: null, frame: null, previewUrl: null });
  }, []);

  /** Pins the note to the video: pauses, locks the time and captures the frame on screen. Opens a note if none is open. */
  const pinDraft = useCallback(() => {
    const video = player.current?.getVideo();
    const current = draftRef.current;
    if (!video || current?.time != null) return;
    video.pause();
    const time = Math.round(video.currentTime * 1000) / 1000;
    // drawImage runs synchronously here, so the frame is exactly the one on screen.
    const frame = video.videoWidth ? captureFrame(video, 1280) : null;
    const next: Draft = { key: current?.key ?? Date.now(), time, frame, previewUrl: null };
    updateDraft(next);
    frame
      ?.then((blob) => {
        const url = URL.createObjectURL(blob);
        if (draftRef.current === next) updateDraft({ ...next, previewUrl: url });
        else URL.revokeObjectURL(url);
      })
      .catch(() => {});
  }, []);

  const cancelDraft = useCallback(() => {
    if (draftRef.current?.previewUrl) URL.revokeObjectURL(draftRef.current.previewUrl);
    updateDraft(null);
  }, []);

  const submitDraft = useCallback(
    (body: string) => {
      const current = draftRef.current;
      if (!current) return;
      const id = add({ body, parentId: null, timestampSec: current.time, frame: current.frame, previewUrl: current.previewUrl });
      updateDraft(null);
      setFilter("open");
      setFocusId(id);
    },
    [add],
  );

  const actions = useMemo<CommentActions>(
    () => ({
      seek: (seconds) => player.current?.seek(seconds),
      openFrame: setLightbox,
      reply: (parentId, body) => add({ body, parentId, timestampSec: null, frame: null, previewUrl: null }),
      update,
      remove,
      retry,
    }),
    [add, update, remove, retry],
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      const handle = player.current;
      if (!handle) return;
      const onButton = event.target instanceof HTMLElement && ["BUTTON", "A"].includes(event.target.tagName);
      const step = event.shiftKey ? 5 : 1;

      switch (event.key) {
        case " ":
          if (onButton) return;
          handle.togglePlay();
          break;
        case "c":
        case "C":
          pinDraft();
          break;
        case "Escape":
          if (!draftRef.current) return;
          cancelDraft();
          break;
        case "ArrowLeft":
          handle.seekBy(-step);
          break;
        case "ArrowRight":
          handle.seekBy(step);
          break;
        case "m":
        case "M":
          handle.toggleMute();
          break;
        case "f":
        case "F":
          handle.toggleFullscreen();
          break;
        default:
          return;
      }
      event.preventDefault();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pinDraft, cancelDraft]);

  return (
    <PeopleProvider value={people}>
      <div className="flex flex-col lg:h-[calc(100vh-3.5rem)]">
        <div className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-2 lg:flex-nowrap lg:px-6">
          <Link
            href={ad.collection ? `/collections/${ad.collection.id}` : "/"}
            aria-label="Back to library"
            className="text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="size-5" />
          </Link>
          <h1 className="min-w-0 basis-[calc(100%-2.5rem)] truncate text-sm font-medium lg:basis-auto">
            {ad.collection && <span className="text-muted-foreground">{ad.collection.name} / </span>}
            {ad.title}
          </h1>
          <Select value={String(version.number)} onValueChange={(v) => router.push(`/ads/${ad.id}?v=${v}`)}>
            <SelectTrigger size="sm" aria-label="Version" className="w-20">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {versions.map((v) => (
                <SelectItem key={v.id} value={String(v.number)}>
                  v{v.number}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={(value) => isStatus(value) && changeStatus(value)}>
            <SelectTrigger size="sm" aria-label="Status" className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUSES.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="outline" onClick={() => setExporting(true)}>
              Export
            </Button>
            <UploadButton adId={ad.id} label="New version" variant="outline" />
          </div>
        </div>

        <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 lg:overflow-y-auto">
            <Player
              versionId={version.id}
              initialUrl={version.videoUrl}
              durationHint={version.durationSec}
              markers={markers}
              startAt={startAt}
              onActiveChange={onActiveChange}
              onMarkerClick={onMarkerClick}
              handleRef={player}
            />
          </div>
          <CommentsPanel
            threads={threads}
            filter={filter}
            onFilterChange={setFilter}
            highlightId={focusId ?? activeId}
            meId={me.id}
            actions={actions}
            draft={draft}
            onStartDraft={startDraft}
            onPinDraft={pinDraft}
            onCancelDraft={cancelDraft}
            onSubmitDraft={submitDraft}
          />
        </div>

        <ExportDialog
          open={exporting}
          onOpenChange={setExporting}
          details={exportDetails}
          comments={comments}
        />

        <Dialog open={lightbox !== null} onOpenChange={(open) => !open && setLightbox(null)}>
          <DialogContent className="max-w-[min(90vw,1280px)] gap-0 p-2 sm:max-w-[min(90vw,1280px)]">
            <DialogTitle className="sr-only">Frame</DialogTitle>
            <DialogDescription className="sr-only">The video frame this note was written on.</DialogDescription>
            {lightbox && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={lightbox} alt="Frame at the time of the note" className="max-h-[80vh] w-full rounded-sm object-contain" />
            )}
          </DialogContent>
        </Dialog>
      </div>
    </PeopleProvider>
  );
}
