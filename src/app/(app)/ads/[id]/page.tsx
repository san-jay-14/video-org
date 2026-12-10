import { notFound } from "next/navigation";
import { ReviewClient } from "@/components/review/review-client";
import type { Comment } from "@/lib/comments-reducer";
import { presignGet } from "@/lib/r2";
import { createClient } from "@/lib/supabase/server";
import type { AdStatus } from "@/lib/status";

const number = (value: string | string[] | undefined) => {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return Number.isFinite(n) ? n : null;
};

export default async function AdPage(props: PageProps<"/ads/[id]">) {
  const { id } = await props.params;
  const query = await props.searchParams;
  const supabase = await createClient();

  // One batch of independent requests; the comments of every version come with it and the right one is picked below.
  const { data: auth } = await supabase.auth.getClaims();
  const [{ data: ad }, { data: allRows }, { data: profiles }] = await Promise.all([
    supabase
      .from("ads")
      .select("id, title, status, collection:collections(id, name), versions(id, number, duration_sec, video_key, ready_at)")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("comments").select("*, version:versions!inner(ad_id)").eq("version.ad_id", id),
    supabase.from("profiles").select("id, display_name"),
  ]);
  const versions = (ad?.versions ?? []).filter((v) => v.ready_at).sort((a, b) => a.number - b.number);
  if (!ad || !auth?.claims || !versions.length) notFound();

  const wanted = number(query.v);
  const version = versions.find((v) => v.number === wanted) ?? versions[versions.length - 1];

  const rows = (allRows ?? []).filter((row) => row.version_id === version.id);
  const videoUrl = await presignGet(version.video_key);

  const names = Object.fromEntries((profiles ?? []).map((p) => [p.id, p.display_name]));
  const paths = rows.map((r) => r.frame_path).filter((p): p is string => !!p);
  const { data: signed } = paths.length ? await supabase.storage.from("frames").createSignedUrls(paths, 3600) : { data: [] };
  const urls = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));

  const comments: Comment[] = rows.map((row) => ({
    id: row.id,
    versionId: row.version_id,
    parentId: row.parent_id,
    authorId: row.author_id,
    authorName: names[row.author_id] ?? "Teammate",
    body: row.body,
    timestampSec: row.timestamp_sec === null ? null : Number(row.timestamp_sec),
    framePath: row.frame_path,
    frameUrl: row.frame_path ? (urls.get(row.frame_path) ?? null) : null,
    resolved: row.resolved,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    status: "saved",
  }));

  const t = number(query.t);
  const c = Array.isArray(query.c) ? query.c[0] : query.c;

  return (
    <ReviewClient
      key={version.id}
      ad={{ id: ad.id, title: ad.title, status: ad.status as AdStatus, collection: ad.collection }}
      versions={versions.map((v) => ({ id: v.id, number: v.number }))}
      version={{ id: version.id, number: version.number, videoUrl, durationSec: Number(version.duration_sec ?? 0) }}
      initialComments={comments}
      me={{ id: auth.claims.sub, name: names[auth.claims.sub] ?? auth.claims.email ?? "" }}
      names={names}
      start={{ t: t !== null && t >= 0 ? t : null, c: c ?? null }}
    />
  );
}
