import { getBrowserClient } from "@/lib/supabase/browser";
import type { VideoMeta } from "@/lib/video-meta";
import type { AdStatus } from "@/lib/status";

export const ALLOWED_TYPES = ["video/mp4", "video/webm", "video/quicktime"] as const;
const EXTENSIONS: Record<string, (typeof ALLOWED_TYPES)[number]> = {
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
};

/** The browser leaves File.type empty for some containers, so fall back to the extension. */
export function contentTypeOf(file: File) {
  const known = ALLOWED_TYPES.find((t) => t === file.type);
  return known ?? EXTENSIONS[file.name.split(".").pop()?.toLowerCase() ?? ""] ?? null;
}

export type UploadTarget =
  | { mode: "new"; title: string; collectionId: string | null; status: AdStatus }
  | { mode: "version"; adId: string };

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Upload failed");
  return data;
}

/** XHR rather than fetch: it reports upload progress. */
function putFile(url: string, file: File, headers: Record<string, string>, onProgress: (ratio: number) => void, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("The upload was rejected")));
    xhr.onerror = () => reject(new Error("The upload failed. Check your connection and try again."));
    xhr.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));
    signal.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(file);
  });
}

type Args = {
  file: File;
  contentType: (typeof ALLOWED_TYPES)[number];
  target: UploadTarget;
  meta: VideoMeta;
  onProgress: (ratio: number) => void;
  signal: AbortSignal;
};

export async function uploadVideo({ file, contentType, target, meta, onProgress, signal }: Args) {
  const { versionId, uploadUrl, headers } = await postJson<{
    adId: string;
    versionId: string;
    uploadUrl: string;
    headers: Record<string, string>;
  }>("/api/uploads/presign", { ...target, filename: file.name, contentType, size: file.size });

  await putFile(uploadUrl, file, headers, onProgress, signal);

  // A missing thumbnail only costs the placeholder image, so it never fails the upload.
  const thumbPath = `thumbs/${versionId}.jpg`;
  const { error } = await getBrowserClient()
    .storage.from("frames")
    .upload(thumbPath, meta.thumb, { contentType: "image/jpeg", upsert: true });

  return postJson<{ adId: string; number: number }>("/api/uploads/complete", {
    versionId,
    durationSec: meta.durationSec,
    thumbPath: error ? undefined : thumbPath,
  });
}
