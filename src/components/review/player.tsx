"use client";

import { memo, useEffect, useImperativeHandle, useRef, useState, type PointerEvent, type Ref } from "react";
import { Maximize, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { findActiveIndex } from "@/lib/active-comment";
import { formatTimecode } from "@/lib/timecode";

export type PlayerHandle = {
  getVideo: () => HTMLVideoElement | null;
  seek: (seconds: number) => void;
  seekBy: (delta: number) => void;
  togglePlay: () => void;
  toggleMute: () => void;
  toggleFullscreen: () => void;
};

export type Marker = { id: string; time: number; label: string };

type Props = {
  versionId: string;
  initialUrl: string;
  durationHint: number;
  /** Open top-level comments, ascending by time. Must keep the same identity until they change. */
  markers: Marker[];
  startAt: number | null;
  onActiveChange: (id: string | null) => void;
  onMarkerClick: (id: string) => void;
  handleRef: Ref<PlayerHandle>;
};

declare global {
  interface Window {
    __renders?: number;
  }
}

/**
 * Playback time never goes into React state. The video element is the source of truth and one
 * requestAnimationFrame loop writes the playhead, fill and time label through refs.
 */
function PlayerImpl({ versionId, initialUrl, durationHint, markers, startAt, onActiveChange, onMarkerClick, handleRef }: Props) {
  if (process.env.NEXT_PUBLIC_E2E_METRICS === "1" && typeof window !== "undefined") window.__renders = (window.__renders ?? 0) + 1;

  const [failed, setFailed] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const totalRef = useRef<HTMLSpanElement>(null);
  const hoverRef = useRef<HTMLDivElement>(null);
  const trackWidth = useRef(0);
  const times = useRef<number[]>([]);
  const ids = useRef<string[]>([]);
  const lastActive = useRef<string | null>(null);
  const lastSecond = useRef(-1);
  const dragging = useRef(false);
  const retried = useRef(false);

  useEffect(() => {
    times.current = markers.map((m) => m.time);
    ids.current = markers.map((m) => m.id);
    lastActive.current = null;
    paint();
    // paint only reads refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markers]);

  function paint() {
    const video = videoRef.current;
    if (!video) return;
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : durationHint;
    const t = video.currentTime;
    const ratio = duration ? Math.min(1, t / duration) : 0;
    if (fillRef.current) fillRef.current.style.transform = `scaleX(${ratio})`;
    if (headRef.current) headRef.current.style.transform = `translate(${ratio * trackWidth.current}px, -50%)`;

    const second = Math.floor(t);
    if (second !== lastSecond.current) {
      lastSecond.current = second;
      if (timeRef.current) timeRef.current.textContent = formatTimecode(t);
      trackRef.current?.setAttribute("aria-valuenow", String(second));
      trackRef.current?.setAttribute("aria-valuetext", formatTimecode(t));
    }

    const index = findActiveIndex(times.current, t);
    const active = index === -1 ? null : ids.current[index];
    if (active !== lastActive.current) {
      lastActive.current = active;
      onActiveChange(active);
    }
  }

  useEffect(() => {
    const video = videoRef.current!;
    const root = rootRef.current!;
    let frame = 0;
    const loop = () => {
      paint();
      frame = requestAnimationFrame(loop);
    };
    const onPlay = () => {
      root.dataset.playing = "true";
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(loop);
    };
    const onStop = () => {
      root.dataset.playing = "false";
      cancelAnimationFrame(frame);
      paint();
    };
    const onMetadata = () => {
      retried.current = false;
      if (totalRef.current) totalRef.current.textContent = formatTimecode(video.duration);
      if (startAt !== null && startAt > 0) video.currentTime = Math.min(startAt, video.duration);
      paint();
    };
    const onVolume = () => {
      root.dataset.muted = String(video.muted);
    };
    const resize = new ResizeObserver(() => {
      trackWidth.current = trackRef.current?.clientWidth ?? 0;
      paint();
    });
    resize.observe(trackRef.current!);

    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onStop);
    video.addEventListener("ended", onStop);
    video.addEventListener("seeking", paint);
    video.addEventListener("seeked", paint);
    video.addEventListener("loadedmetadata", onMetadata);
    video.addEventListener("durationchange", paint);
    video.addEventListener("volumechange", onVolume);
    if (video.readyState >= 1) onMetadata();
    // The browser may have failed to load the video before React attached its error handler.
    if (video.error) void onError();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onStop);
      video.removeEventListener("ended", onStop);
      video.removeEventListener("seeking", paint);
      video.removeEventListener("seeked", paint);
      video.removeEventListener("loadedmetadata", onMetadata);
      video.removeEventListener("durationchange", paint);
      video.removeEventListener("volumechange", onVolume);
    };
    // The handlers only read refs and the stable callbacks passed in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** A presigned URL expires after an hour. Fetch a fresh one once, then give up. */
  async function onError() {
    const video = videoRef.current!;
    if (retried.current) return setFailed(true);
    retried.current = true;
    try {
      const res = await fetch(`/api/videos/${versionId}/url`);
      if (!res.ok) throw new Error();
      const { url } = await res.json();
      const resumeAt = video.currentTime;
      const wasPlaying = !video.paused;
      video.src = url;
      video.currentTime = resumeAt;
      if (wasPlaying) void video.play().catch(() => {});
    } catch {
      setFailed(true);
    }
  }

  const seek = (seconds: number) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration)) return;
    video.currentTime = Math.max(0, Math.min(video.duration, seconds));
    paint();
  };

  useImperativeHandle(handleRef, () => ({
    getVideo: () => videoRef.current,
    seek,
    seekBy: (delta) => seek((videoRef.current?.currentTime ?? 0) + delta),
    togglePlay: () => {
      const video = videoRef.current;
      if (!video) return;
      if (video.paused) void video.play().catch(() => {});
      else video.pause();
    },
    toggleMute: () => {
      if (videoRef.current) videoRef.current.muted = !videoRef.current.muted;
    },
    toggleFullscreen: () => {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void rootRef.current?.requestFullscreen();
    },
  }));

  const ratioFromPointer = (event: PointerEvent) => {
    const rect = trackRef.current!.getBoundingClientRect();
    return Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  };
  const duration = () => {
    const d = videoRef.current?.duration;
    return d && Number.isFinite(d) ? d : durationHint;
  };

  function onPointerDown(event: PointerEvent) {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragging.current = true;
    trackRef.current!.dataset.dragging = "true";
    seek(ratioFromPointer(event) * duration());
  }
  function onPointerMove(event: PointerEvent) {
    const ratio = ratioFromPointer(event);
    if (dragging.current) seek(ratio * duration());
    const tip = hoverRef.current;
    if (tip) {
      tip.textContent = formatTimecode(ratio * duration());
      const x = ratio * trackWidth.current;
      // Keep the label inside the track's ends.
      tip.style.transform = `translateX(${Math.max(16, Math.min(trackWidth.current - 16, x))}px) translateX(-50%)`;
    }
  }
  function onPointerUp() {
    dragging.current = false;
    delete trackRef.current!.dataset.dragging;
  }

  return (
    <div ref={rootRef} data-playing="false" data-muted="false" className="group/player flex flex-col bg-background [&:fullscreen]:h-screen [&:fullscreen]:bg-black">
      <div className="relative aspect-video max-h-[70vh] w-full bg-[#0B0D10] group-[:fullscreen]/player:aspect-auto group-[:fullscreen]/player:max-h-none group-[:fullscreen]/player:min-h-0 group-[:fullscreen]/player:flex-1">
        <video
          ref={videoRef}
          src={initialUrl}
          preload="metadata"
          playsInline
          crossOrigin="anonymous"
          aria-label="Video"
          className="size-full object-contain"
          onClick={() => {
            const v = videoRef.current!;
            if (v.paused) void v.play().catch(() => {});
            else v.pause();
          }}
          onError={onError}
        />
        {failed && (
          <div role="alert" className="absolute inset-0 grid place-items-center bg-[#0B0D10] p-6 text-center text-white">
            <p>This video could not be loaded. Reload the page to try again.</p>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 border-b px-4 py-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Play or pause"
          onClick={() => {
            const v = videoRef.current!;
            if (v.paused) void v.play().catch(() => {});
            else v.pause();
          }}
        >
          <Play className="group-data-[playing=true]/player:hidden" />
          <Pause className="hidden group-data-[playing=true]/player:block" />
        </Button>
        <div className="min-w-24 text-xs tabular-nums text-muted-foreground">
          <span ref={timeRef}>0:00</span> / <span ref={totalRef}>{formatTimecode(durationHint)}</span>
        </div>

        <div className="group/track relative flex h-6 flex-1 items-center">
          <div
            ref={trackRef}
            role="slider"
            tabIndex={0}
            aria-label="Seek"
            aria-valuemin={0}
            aria-valuemax={Math.floor(durationHint)}
            aria-valuenow={0}
            aria-valuetext="0:00"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className="peer relative h-1.5 w-full cursor-pointer touch-none rounded-full bg-border transition-[height] duration-150 group-hover/track:h-2.5 data-[dragging=true]:h-2.5"
          >
            <div ref={fillRef} className="absolute inset-0 origin-left rounded-full bg-brand" style={{ transform: "scaleX(0)" }} />
            <div
              ref={headRef}
              className="pointer-events-none absolute top-1/2 left-0 -ml-1.5 size-3 scale-0 rounded-full bg-brand ring-2 ring-background transition-transform duration-150 group-hover/track:scale-100 group-focus-within/track:scale-100 peer-data-[dragging=true]:scale-100"
              style={{ transform: "translate(0px, -50%)" }}
            />
          </div>
          <div
            ref={hoverRef}
            aria-hidden
            className="pointer-events-none absolute -top-6 left-0 hidden rounded-sm bg-foreground px-1.5 py-0.5 text-xs tabular-nums text-background group-hover/track:block"
          />
          <div className="pointer-events-none absolute inset-x-0 top-1/2">
            {markers.map((marker) => (
              <MarkerDot key={marker.id} marker={marker} duration={durationHint} onClick={onMarkerClick} seek={seek} />
            ))}
          </div>
        </div>

        <Button variant="ghost" size="icon" aria-label="Mute or unmute" onClick={() => {
          const v = videoRef.current!;
          v.muted = !v.muted;
        }}>
          <Volume2 className="group-data-[muted=true]/player:hidden" />
          <VolumeX className="hidden group-data-[muted=true]/player:block" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Fullscreen"
          onClick={() => {
            if (document.fullscreenElement) void document.exitFullscreen();
            else void rootRef.current?.requestFullscreen();
          }}
        >
          <Maximize />
        </Button>
      </div>
    </div>
  );
}

function MarkerDot({
  marker,
  duration,
  onClick,
  seek,
}: {
  marker: Marker;
  duration: number;
  onClick: (id: string) => void;
  seek: (seconds: number) => void;
}) {
  const percent = duration ? Math.min(100, (marker.time / duration) * 100) : 0;
  // Tooltips near either end are anchored to that end so they stay inside the viewport.
  const align = percent < 12 ? "left-0" : percent > 88 ? "right-0" : "left-1/2 -translate-x-1/2";
  return (
    <button
      type="button"
      aria-label={`Note at ${formatTimecode(marker.time)}: ${marker.label}`}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => {
        seek(marker.time);
        onClick(marker.id);
      }}
      className="group/marker pointer-events-auto absolute top-0 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand ring-2 ring-background"
      style={{ left: `${percent}%` }}
    >
      <span
        className={`pointer-events-none absolute bottom-4 hidden w-max max-w-56 rounded-sm bg-foreground px-2 py-1 text-left text-xs text-background group-hover/marker:block group-focus-visible/marker:block ${align}`}
      >
        <span className="tabular-nums">{formatTimecode(marker.time)}</span> {marker.label}
      </span>
    </button>
  );
}

export const Player = memo(PlayerImpl);
