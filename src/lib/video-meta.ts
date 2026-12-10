import { captureFrame } from "@/lib/capture-frame";

export type VideoMeta = { durationSec: number; thumb: Blob };

/** Reads duration and a 640 px thumbnail from a local file, before anything is uploaded. */
export function readVideoMeta(file: File): Promise<VideoMeta> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "metadata";
  video.muted = true;
  video.playsInline = true;

  return new Promise<VideoMeta>((resolve, reject) => {
    const fail = () => reject(new Error("This video can't be read in the browser. Try an MP4 (H.264) or WebM."));
    video.onerror = fail;
    video.onloadedmetadata = () => {
      if (!Number.isFinite(video.duration) || video.duration <= 0) return fail();
      video.currentTime = Math.min(1, video.duration / 2);
    };
    video.onseeked = () => {
      captureFrame(video, 640).then((thumb) => resolve({ durationSec: video.duration, thumb }), fail);
    };
    video.src = url;
  }).finally(() => {
    URL.revokeObjectURL(url);
    video.removeAttribute("src");
  });
}
