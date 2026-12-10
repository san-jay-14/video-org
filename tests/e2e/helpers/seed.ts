import { execFileSync } from "node:child_process";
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
    ready_at: new Date().toISOString(),
  });
  if (versionError) throw versionError;
  return ad.id;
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
