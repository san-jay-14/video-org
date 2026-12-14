"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, Sparkles } from "lucide-react";
import { UploadButton } from "@/components/upload/upload-provider";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { captureFrame } from "@/lib/capture-frame";
import { neighbourTime } from "@/lib/comment-view";
import { selectThreads, type Comment } from "@/lib/comments-reducer";
import { updateAd } from "@/lib/update-ad";
import { STATUSES, isStatus, type AdStatus } from "@/lib/status";
import { toast } from "@/lib/toast";
import { useStoredFlag } from "@/lib/use-stored-flag";
import type { CommentActions } from "./comment-item";
import { CommentsPanel, type Filter } from "./comments-panel";
import type { Attachment } from "./composer";
import { PeopleProvider, type People } from "./people";
import { Player, type Marker, type PlayerHandle } from "./player";
import { useComments } from "./use-comments";

const ExportDialog = dynamic(() => import("./export-dialog").then((m) => m.ExportDialog));
const FrameLightbox = dynamic(() => import("./frame-lightbox").then((m) => m.FrameLightbox));
const FrameAnnotator = dynamic(() => import("./frame-annotator").then((m) => m.FrameAnnotator));
const ShortcutsDialog = dynamic(() => import("./shortcuts-dialog").then((m) => m.ShortcutsDialog));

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
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const attachmentRef = useRef<Attachment | null>(null);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [shortcuts, setShortcuts] = useState(false);
  const [annotating, setAnnotating] = useState<Blob | null>(null);
  const [pauseOnType, setPauseOnType] = useStoredFlag("pause-on-type", false);
  // The dialogs load the first time one is wanted, not with the page.
  const [dialogsLoaded, setDialogsLoaded] = useState(false);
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

  const updateAttachment = (next: Attachment | null) => {
    attachmentRef.current = next;
    setAttachment(next);
  };

  /** Pins the note to the video: pauses, locks the time and captures the frame on screen. */
  const attachFrame = useCallback(() => {
    const video = player.current?.getVideo();
    if (!video || attachmentRef.current) return;
    video.pause();
    const time = Math.round(video.currentTime * 1000) / 1000;
    // drawImage runs synchronously here, so the frame is exactly the one on screen.
    const frame = video.videoWidth ? captureFrame(video, 1280) : null;
    const next: Attachment = { time, frame, previewUrl: null };
    updateAttachment(next);
    frame
      ?.then((blob) => {
        const url = URL.createObjectURL(blob);
        if (attachmentRef.current === next) updateAttachment({ ...next, previewUrl: url });
        else URL.revokeObjectURL(url);
      })
      .catch(() => {});
  }, []);

  const detachFrame = useCallback(() => {
    if (attachmentRef.current?.previewUrl) URL.revokeObjectURL(attachmentRef.current.previewUrl);
    updateAttachment(null);
  }, []);

  /** Draws on the captured frame in a dialog; the marked-up picture replaces the original. */
  const annotate = useCallback(async () => {
    const frame = await attachmentRef.current?.frame;
    if (!frame) return;
    setDialogsLoaded(true);
    setAnnotating(frame);
  }, []);

  const saveMarkup = useCallback((marked: Blob) => {
    const current = attachmentRef.current;
    if (!current) return;
    if (current.previewUrl) URL.revokeObjectURL(current.previewUrl);
    updateAttachment({ time: current.time, frame: Promise.resolve(marked), previewUrl: URL.createObjectURL(marked) });
    setAnnotating(null);
  }, []);

  /** Takes the frame on screen now in place of the one already pinned. */
  const retakeFrame = useCallback(() => {
    detachFrame();
    attachFrame();
  }, [attachFrame, detachFrame]);

  /** Jumps the video to the previous or next pinned note and highlights it. */
  const stepNote = useCallback(
    (direction: -1 | 1) => {
      const video = player.current?.getVideo();
      if (!video) return;
      const target = neighbourTime(
        markers.map((m) => m.time),
        video.currentTime,
        direction,
      );
      if (target === null) return;
      player.current?.seek(target);
      setFocusId(markers.find((m) => m.time === target)?.id ?? null);
    },
    [markers],
  );

  const pauseForTyping = useCallback(() => {
    if (!pauseOnType) return;
    const video = player.current?.getVideo();
    if (video && !video.paused) video.pause();
  }, [pauseOnType]);

  const submitNote = useCallback(
    (body: string) => {
      const current = attachmentRef.current;
      const id = add({
        body,
        parentId: null,
        timestampSec: current?.time ?? null,
        frame: current?.frame ?? null,
        previewUrl: current?.previewUrl ?? null,
      });
      updateAttachment(null);
      setFilter("open");
      setFocusId(id);
    },
    [add],
  );

  const actions = useMemo<Omit<CommentActions, "tag">>(
    () => ({
      seek: (seconds) => player.current?.seek(seconds),
      openFrame: (url) => {
        setDialogsLoaded(true);
        setLightbox(url);
      },
      reply: (parentId, body) => add({ body, parentId, timestampSec: null, frame: null, previewUrl: null }),
      update,
      remove,
      retry,
      copyLink: (id) => {
        const url = `${location.origin}/ads/${ad.id}?v=${version.number}&c=${id}`;
        navigator.clipboard.writeText(url).then(
          () => toast.success("Link copied."),
          () => toast.error("Could not copy the link."),
        );
      },
    }),
    [add, update, remove, retry, ad.id, version.number],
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
          attachFrame();
          break;
        case "Escape":
          if (!attachmentRef.current) return;
          detachFrame();
          break;
        case "ArrowLeft":
          handle.seekBy(-step);
          break;
        case "ArrowRight":
          handle.seekBy(step);
          break;
        case "j":
        case "J":
          stepNote(1);
          break;
        case "k":
        case "K":
          stepNote(-1);
          break;
        case "/":
          document.getElementById("comment-search")?.focus();
          break;
        case "?":
          setDialogsLoaded(true);
          setShortcuts(true);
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
  }, [attachFrame, detachFrame, stepNote]);

  return (
    <PeopleProvider value={people}>
      <div className="flex flex-col lg:h-screen">
        <div className="flex min-h-16 chrome shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-white/10 bg-(image:--chrome-top) px-4 py-2 lg:flex-nowrap lg:px-6">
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
          <Select
            label="Version"
            value={String(version.number)}
            onValueChange={(v) => router.push(`/ads/${ad.id}?v=${v}`)}
            options={versions.map((v) => ({ value: String(v.number), label: `v${v.number}` }))}
            className="w-24!"
          />
          <Select
            label="Status"
            value={status}
            onValueChange={(value) => isStatus(value) && changeStatus(value)}
            options={STATUSES.map((s) => ({ value: s.value, label: s.label }))}
            className="w-44!"
          />
          <div className="ml-auto flex items-center gap-2">
            <Button variant="outline" onClick={() => {
                setDialogsLoaded(true);
                setExporting(true);
              }}>
              <Sparkles className="text-violet-ink" data-icon="inline-start" />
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
            versionId={version.id}
            threads={threads}
            filter={filter}
            onFilterChange={setFilter}
            highlightId={focusId ?? activeId}
            highlightPinned={focusId !== null}
            me={me}
            actions={actions}
            attachment={attachment}
            onAttachFrame={attachFrame}
            onDetachFrame={detachFrame}
            onRetake={retakeFrame}
            onAnnotate={annotate}
            onSubmitNote={submitNote}
            onStep={stepNote}
            onShortcuts={() => {
              setDialogsLoaded(true);
              setShortcuts(true);
            }}
            pauseOnType={pauseOnType}
            onPauseOnTypeChange={setPauseOnType}
            onComposerInput={pauseForTyping}
          />
        </div>

        {dialogsLoaded && (
          <>
            <ExportDialog open={exporting} onOpenChange={setExporting} details={exportDetails} comments={comments} />
            <FrameLightbox url={lightbox} onClose={() => setLightbox(null)} />
            <FrameAnnotator open={annotating !== null} onOpenChange={(open) => !open && setAnnotating(null)} frame={annotating} onSave={saveMarkup} />
            <ShortcutsDialog open={shortcuts} onOpenChange={setShortcuts} />
          </>
        )}
      </div>
    </PeopleProvider>
  );
}
