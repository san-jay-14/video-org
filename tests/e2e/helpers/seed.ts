import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { r2Put } from "./r2";
import { serviceClient } from "./supabase";

const service = serviceClient();
export const PREFIX = "__e2e__";

export async function seedCollection(name: string) {
  const { data, error } = await service.from("collections").insert({ name }).select("id").single();
  if (error) throw error;
  return data.id;
}

/** An ad with one finished version, created without touching R2. */
export async function seedAd(opts: {
  title: string;
  status?: "idea" | "in_progress" | "approved";
  collectionId?: string | null;
  thumbPath?: string | null;
  fileName?: string | null;
}) {
  const { data: ad, error } = await service
    .from("ads")
    .insert({ title: opts.title, status: opts.status ?? "in_progress", collection_id: opts.collectionId ?? null })
    .select("id")
    .single();
  if (error) throw error;
  const { error: versionError } = await service.from("versions").insert({
    ad_id: ad.id,
    number: 1,
    video_key: `${PREFIX}/seed-${ad.id}.webm`,
    content_type: "video/webm",
    duration_sec: 8,
    thumb_path: opts.thumbPath ?? null,
    file_name: opts.fileName ?? null,
    ready_at: new Date().toISOString(),
  });
  if (versionError) throw versionError;
  return ad.id;
}

const sample = () => readFileSync("tests/fixtures/sample.webm");

/** An ad whose version has the real 8 s sample video in R2, so the review page can play it. */
export async function seedVideoAd(title: string) {
  const adId = await seedAd({ title });
  const { data: version, error } = await service.from("versions").select("id").eq("ad_id", adId).single();
  if (error) throw error;
  const key = `${PREFIX}/video-${version.id}.webm`;
  await r2Put(key, sample(), "video/webm");
  await service.from("versions").update({ video_key: key }).eq("id", version.id);
  return { adId, versionId: version.id };
}

/** Another teammate to author comments the e2e user may not edit. */
export async function otherUserId() {
  const { data: profiles, error } = await service.from("profiles").select("id");
  if (error) throw error;
  const { data: users } = await service.auth.admin.listUsers();
  const mine = users.users.find((u) => u.email === process.env.E2E_EMAIL)!.id;
  return profiles.find((p) => p.id !== mine)!.id;
}

export async function seedComment(c: {
  versionId: string;
  authorId: string;
  body: string;
  timestampSec?: number;
  parentId?: string;
  resolved?: boolean;
  framePath?: string;
}) {
  const { data, error } = await service
    .from("comments")
    .insert({
      version_id: c.versionId,
      author_id: c.authorId,
      body: c.body,
      timestamp_sec: c.parentId ? null : (c.timestampSec ?? 1),
      parent_id: c.parentId ?? null,
      resolved: c.resolved ?? false,
      frame_path: c.framePath ?? null,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function uploadFrame(path: string, jpeg: Buffer) {
  const { error } = await service.storage.from("frames").upload(path, jpeg, { contentType: "image/jpeg", upsert: true });
  if (error) throw error;
}

export async function cleanupRows() {
  await service.from("ads").delete().like("title", `${PREFIX}%`);
  await service.from("collections").delete().like("name", `${PREFIX}%`);
}

/** Rows plus R2 videos and Storage images. Use after tests that upload; cleanupRows only knows the database. */
export function cleanupAll() {
  execFileSync(process.execPath, ["scripts/cleanup-e2e.mjs"], { stdio: "ignore" });
}
