"use client";

import { useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { FileVideo, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { CollectionSummary } from "@/lib/library";
import { STATUSES, isStatus, type AdStatus } from "@/lib/status";
import { getBrowserClient } from "@/lib/supabase/browser";
import type { NameMatch } from "@/lib/file-name";
import { contentTypeOf, uploadVideo, type UploadTarget } from "@/lib/upload";
import { readVideoMeta } from "@/lib/video-meta";

const NO_COLLECTION = "none";
const NEW_COLLECTION = "new";

type Props = {
  collections: CollectionSummary[];
  ads: { id: string; title: string }[];
  maxMb: number;
  presetAdId?: string;
  onDone: () => void;
};

const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;

export function UploadForm({ collections, ads, maxMb, presetAdId, onDone }: Props) {
  const router = useRouter();
  const abort = useRef<AbortController | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [mode, setMode] = useState<UploadTarget["mode"]>(presetAdId ? "version" : "new");
  const [title, setTitle] = useState("");
  const [collection, setCollection] = useState(NO_COLLECTION);
  const [newCollection, setNewCollection] = useState("");
  const [status, setStatus] = useState<AdStatus>("in_progress");
  const [adId, setAdId] = useState(presetAdId ?? "");
  const [phase, setPhase] = useState<"idle" | "preparing" | "uploading">("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [match, setMatch] = useState<NameMatch | null>(null);
  const [checking, setChecking] = useState(false);
  const [keepAsNew, setKeepAsNew] = useState(false);
  const check = useRef<AbortController | null>(null);

  // Closing the dialog unmounts this form, which cancels an upload in flight.
  useEffect(
    () => () => {
      abort.current?.abort();
      check.current?.abort();
    },
    [],
  );

  /** Asks the server whether this file name looks like an ad that already exists. A failed check never blocks an upload. */
  async function lookForDuplicate(name: string) {
    check.current?.abort();
    const controller = new AbortController();
    check.current = controller;
    setMatch(null);
    setKeepAsNew(false);
    setChecking(true);
    try {
      const res = await fetch(`/api/uploads/check?name=${encodeURIComponent(name)}`, { signal: controller.signal });
      const data = res.ok ? await res.json() : { matches: [] };
      if (!controller.signal.aborted) setMatch(data.matches[0] ?? null);
    } catch {
      // Aborted by a newer file, or offline: carry on without a warning.
    } finally {
      if (!controller.signal.aborted) setChecking(false);
    }
  }

  function choose(candidate: File | undefined) {
    if (!candidate) return;
    setError(null);
    if (!contentTypeOf(candidate)) return setFileError("Choose an MP4, WebM or MOV video.");
    if (candidate.size > maxMb * 1024 * 1024) return setFileError(`File is larger than ${maxMb} MB.`);
    setFileError(null);
    setFile(candidate);
    if (!title) setTitle(candidate.name.replace(/\.[^.]+$/, "").slice(0, 120));
    void lookForDuplicate(candidate.name);
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    choose(event.dataTransfer.files[0]);
  }

  // A suspected duplicate has to be answered before a new ad is created.
  const undecided = mode === "new" && (checking || (!!match && !keepAsNew));
  const ready =
    !!file && !undecided && (mode === "new" ? !!title.trim() && (collection !== NEW_COLLECTION || !!newCollection.trim()) : !!adId);
  const busy = phase !== "idle";

  async function submit(event: FormEvent) {
    event.preventDefault();
    const contentType = file && contentTypeOf(file);
    if (!file || !contentType || !ready) return;

    const controller = new AbortController();
    abort.current = controller;
    setError(null);
    setProgress(0);
    setPhase("preparing");

    try {
      const meta = await readVideoMeta(file);
      let target: UploadTarget;
      if (mode === "version") {
        target = { mode, adId };
      } else {
        let collectionId = collection === NO_COLLECTION ? null : collection;
        if (collection === NEW_COLLECTION) {
          const { data, error } = await getBrowserClient()
            .from("collections")
            .insert({ name: newCollection.trim() })
            .select("id")
            .single();
          if (error) throw new Error("Could not create the collection.");
          collectionId = data.id;
        }
        target = { mode, title: title.trim(), collectionId, status };
      }

      setPhase("uploading");
      const result = await uploadVideo({ file, contentType, target, meta, onProgress: setProgress, signal: controller.signal });
      onDone();
      router.refresh();
      router.push(`/ads/${result.adId}?v=${result.number}`);
    } catch (err) {
      setPhase("idle");
      if (controller.signal.aborted) return;
      setError(err instanceof Error ? err.message : "Upload failed");
    }
  }

  if (busy && file) {
    const percent = Math.round(progress * 100);
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <FileVideo className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{file.name}</p>
            <p className="text-muted-foreground tabular-nums">
              {phase === "preparing" ? "Reading video" : percent < 100 ? `${percent}%` : "Finishing"}
            </p>
          </div>
        </div>
        <div
          role="progressbar"
          aria-label="Upload progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="h-1 overflow-hidden rounded-full bg-border"
        >
          <div className="h-full bg-brand" style={{ width: `${percent}%` }} />
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => abort.current?.abort()}>
            Cancel
          </Button>
        </DialogFooter>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <label
        htmlFor="upload-file"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed border-border-strong p-6 text-center transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand ${dragging ? "bg-brand-subtle" : "hover:bg-subtle"}`}
      >
        <input
          id="upload-file"
          type="file"
          accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
          className="sr-only"
          onChange={(e) => choose(e.target.files?.[0])}
        />
        {file ? (
          <>
            <span className="max-w-full truncate font-medium">{file.name}</span>
            <span className="text-muted-foreground">{megabytes(file.size)}. Choose another file</span>
          </>
        ) : (
          <>
            <Upload className="size-5 text-muted-foreground" aria-hidden />
            <span className="font-medium">Drop a video here, or choose a file</span>
            <span className="text-muted-foreground">MP4, WebM or MOV, up to {maxMb} MB</span>
          </>
        )}
      </label>
      {fileError && (
        <p role="alert" className="text-destructive">
          {fileError}
        </p>
      )}

      {mode === "new" && match && !keepAsNew && (
        <div role="status" className="flex flex-col gap-3 rounded-lg border bg-subtle p-3">
          <p>
            {match.sameFile ? "A file with this name was already uploaded to " : "This looks like a version of "}
            <span className="font-medium">{match.title}</span> (latest is v{match.latestVersion}). Upload it as v{match.latestVersion + 1}{" "}
            instead?
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setMode("version");
                setAdId(match.adId);
              }}
            >
              Upload as new version
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setKeepAsNew(true)}>
              Keep as a new ad
            </Button>
          </div>
        </div>
      )}

      <Tabs value={mode} onValueChange={(value) => setMode(value as UploadTarget["mode"])}>
        <TabsList aria-label="Upload as" className="w-full">
          <TabsTrigger value="new" aria-controls={undefined}>
            New ad
          </TabsTrigger>
          <TabsTrigger value="version" disabled={!ads.length} aria-controls={undefined}>
            New version
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {mode === "new" ? (
        <>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="upload-title" className="font-medium">
              Title
            </label>
            <Input id="upload-title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="upload-collection" className="font-medium">
              Collection
            </label>
            <Select value={collection} onValueChange={setCollection}>
              <SelectTrigger id="upload-collection" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_COLLECTION}>No collection</SelectItem>
                {collections.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
                <SelectItem value={NEW_COLLECTION}>New collection</SelectItem>
              </SelectContent>
            </Select>
            {collection === NEW_COLLECTION && (
              <Input
                aria-label="New collection name"
                placeholder="Collection name"
                maxLength={80}
                value={newCollection}
                onChange={(e) => setNewCollection(e.target.value)}
                autoFocus
              />
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="upload-status" className="font-medium">
              Status
            </label>
            <Select value={status} onValueChange={(value) => isStatus(value) && setStatus(value)}>
              <SelectTrigger id="upload-status" className="w-full">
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
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="upload-ad" className="font-medium">
            Ad
          </label>
          <Select value={adId} onValueChange={setAdId}>
            <SelectTrigger id="upload-ad" className="w-full">
              <SelectValue placeholder="Choose an ad" />
            </SelectTrigger>
            <SelectContent>
              {ads.map((ad) => (
                <SelectItem key={ad.id} value={ad.id}>
                  {ad.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={!ready}>
          Upload
        </Button>
      </DialogFooter>
    </form>
  );
}
