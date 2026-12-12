"use client";

import { useCallback, useEffect, useReducer, useRef } from "react";
import { toast } from "@/lib/toast";
import { commentsReducer, type Comment } from "@/lib/comments-reducer";
import type { Database } from "@/lib/db-types";
import { signFrameUrls } from "@/lib/frame-urls";
import { getBrowserClient } from "@/lib/supabase/browser";

type Row = Database["public"]["Tables"]["comments"]["Row"];

export type Draft = {
  body: string;
  parentId: string | null;
  timestampSec: number | null;
  /** The captured frame; resolves in the background and is never awaited before the UI updates. */
  frame: Promise<Blob> | null;
  previewUrl: string | null;
};

type Me = { id: string; name: string };

export function useComments(versionId: string, initial: Comment[], me: Me, names: Record<string, string>) {
  const supabase = getBrowserClient();
  const [comments, dispatch] = useReducer(commentsReducer, initial);
  const latest = useRef(comments);
  const frames = useRef(new Map<string, Blob>());
  const uploaded = useRef(new Set<string>());
  const blobUrls = useRef(new Set<string>());

  useEffect(() => {
    latest.current = comments;
  }, [comments]);

  // Object urls for our own frames live as long as the page does.
  useEffect(() => {
    const urls = blobUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const fromRow = useCallback(
    (row: Row): Comment => ({
      id: row.id,
      versionId: row.version_id,
      parentId: row.parent_id,
      authorId: row.author_id,
      authorName: names[row.author_id] ?? "Teammate",
      body: row.body,
      timestampSec: row.timestamp_sec === null ? null : Number(row.timestamp_sec),
      framePath: row.frame_path,
      frameUrl: null,
      resolved: row.resolved,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      status: "saved",
    }),
    [names],
  );

  /** Fills in signed urls. A frame may still be uploading when its row arrives, so unsigned ones are retried. */
  const attachFrames = useCallback(async (list: Comment[]) => {
    let pending = list.filter((c) => c.framePath && !c.frameUrl);
    for (let attempt = 0; attempt < 5 && pending.length; attempt++) {
      if (attempt) await new Promise((resolve) => setTimeout(resolve, 600));
      const urls = await signFrameUrls(pending.map((c) => c.framePath));
      pending.forEach((c) => {
        const url = urls[c.framePath!];
        if (url) dispatch({ type: "patch", id: c.id, patch: { frameUrl: url } });
      });
      pending = pending.filter((c) => !urls[c.framePath!]);
    }
  }, []);

  /** Uploads the frame and inserts the row. Safe to repeat: each step is skipped once it has succeeded. */
  const persist = useCallback(
    async (comment: Comment) => {
      try {
        const blob = frames.current.get(comment.id);
        const framePath = blob ? comment.framePath : null;
        // The bucket has no update policy, so a frame is uploaded once and a retry skips it.
        // Upload and insert run together: waiting for one before the other would delay other people.
        const needsUpload = !!blob && !!framePath && !uploaded.current.has(comment.id);
        const [upload, insert] = await Promise.all([
          needsUpload
            ? supabase.storage.from("frames").upload(framePath!, blob!, { contentType: "image/jpeg" })
            : { error: null },
          supabase.from("comments").insert({
            id: comment.id,
            version_id: comment.versionId,
            parent_id: comment.parentId,
            body: comment.body,
            timestamp_sec: comment.timestampSec,
            frame_path: framePath,
          }),
        ]);
        if (!upload.error && needsUpload) uploaded.current.add(comment.id);
        if (upload.error) throw upload.error;
        // 23505: an earlier attempt already landed.
        if (insert.error && insert.error.code !== "23505") throw insert.error;
        frames.current.delete(comment.id);
        dispatch({ type: "confirm", id: comment.id });
      } catch {
        dispatch({ type: "fail", id: comment.id });
      }
    },
    [supabase],
  );

  /** Dispatch first; everything slow happens afterwards. */
  const add = useCallback(
    (draft: Draft) => {
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const comment: Comment = {
        id,
        versionId,
        parentId: draft.parentId,
        authorId: me.id,
        authorName: me.name,
        body: draft.body,
        timestampSec: draft.timestampSec,
        framePath: draft.frame ? `frames/${versionId}/${id}.jpg` : null,
        frameUrl: draft.previewUrl,
        resolved: false,
        createdAt: now,
        updatedAt: now,
        status: "pending",
      };
      if (draft.previewUrl) blobUrls.current.add(draft.previewUrl);
      dispatch({ type: "add", comment });

      void (async () => {
        if (draft.frame) {
          try {
            const blob = await draft.frame;
            frames.current.set(id, blob);
            if (!draft.previewUrl) {
              const url = URL.createObjectURL(blob);
              blobUrls.current.add(url);
              dispatch({ type: "patch", id, patch: { frameUrl: url } });
            }
          } catch {
            // No frame is better than no comment.
          }
        }
        await persist(comment);
      })();
      return id;
    },
    [versionId, me, persist],
  );

  const retry = useCallback(
    (id: string) => {
      const comment = latest.current.find((c) => c.id === id);
      if (!comment) return;
      dispatch({ type: "retry", id });
      void persist(comment);
    },
    [persist],
  );

  const update = useCallback(
    async (id: string, patch: { body?: string; resolved?: boolean }) => {
      const before = latest.current.find((c) => c.id === id);
      if (!before) return;
      dispatch({ type: "patch", id, patch });
      const { error } = await supabase.from("comments").update(patch).eq("id", id);
      if (error) {
        dispatch({ type: "patch", id, patch: { body: before.body, resolved: before.resolved } });
        toast.error("Could not save the change.");
      }
    },
    [supabase],
  );

  const remove = useCallback(
    async (id: string) => {
      const comment = latest.current.find((c) => c.id === id);
      if (!comment) return;
      const replies = latest.current.filter((c) => c.parentId === id);
      dispatch({ type: "remove", id });
      if (comment.status !== "saved") {
        frames.current.delete(id);
        return;
      }
      const { error } = await supabase.from("comments").delete().eq("id", id);
      if (error) {
        [comment, ...replies].forEach((c) => dispatch({ type: "add", comment: c }));
        toast.error("Could not delete the note.");
        return;
      }
      if (comment.framePath) void supabase.storage.from("frames").remove([comment.framePath]);
    },
    [supabase],
  );

  // Realtime: other people's changes arrive here. Our own echo is deduplicated by id in the reducer.
  useEffect(() => {
    const refetch = async () => {
      const { data } = await supabase.from("comments").select("*").eq("version_id", versionId);
      if (!data) return;
      const list = data.map(fromRow);
      dispatch({ type: "sync", comments: list });
      void attachFrames(list);
    };

    const channel = supabase
      .channel(`comments:${versionId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "comments", filter: `version_id=eq.${versionId}` },
        (payload) => {
          // Deletes can't be filtered by column, so they arrive for every ad; unknown ids are ignored.
          if (payload.eventType === "DELETE") return dispatch({ type: "remove", id: (payload.old as Row).id });
          const comment = fromRow(payload.new as Row);
          dispatch({ type: "upsert", comment });
          void attachFrames([comment]);
        },
      )
      // Fires on first connect and after every reconnect: anything missed while offline is refetched.
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void refetch();
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, versionId, fromRow, attachFrames]);

  return { comments, add, retry, update, remove };
}
