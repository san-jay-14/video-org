import { NextResponse, after, type NextRequest } from "next/server";
import { z } from "zod";
import { authenticate, jsonError } from "@/lib/api";
import { VIDEO_TYPES, deleteObjects, maxUploadBytes, presignPut, videoKey } from "@/lib/r2";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const file = {
  filename: z.string().min(1).max(255),
  contentType: z.enum(Object.keys(VIDEO_TYPES) as [keyof typeof VIDEO_TYPES, ...(keyof typeof VIDEO_TYPES)[]]),
  size: z.number().int().positive(),
};

const bodySchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("new"),
    title: z.string().trim().min(1).max(120),
    collectionId: z.uuid().nullish(),
    status: z.enum(["idea", "in_progress", "approved"]).default("in_progress"),
    ...file,
  }),
  z.object({ mode: z.literal("version"), adId: z.uuid(), ...file }),
]);

/** Uploads that were never completed disappear after an hour. */
async function purgeStaleUploads(supabase: Supabase, userId: string) {
  const cutoff = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { data: stale } = await supabase
    .from("versions")
    .select("id, ad_id, video_key")
    .is("ready_at", null)
    .eq("created_by", userId)
    .lt("created_at", cutoff);
  if (!stale?.length) return;

  await deleteObjects(stale.map((v) => v.video_key));
  await supabase.from("versions").delete().in("id", stale.map((v) => v.id));

  const adIds = [...new Set(stale.map((v) => v.ad_id))];
  const { data: stillUsed } = await supabase.from("versions").select("ad_id").in("ad_id", adIds);
  const used = new Set(stillUsed?.map((v) => v.ad_id));
  const empty = adIds.filter((id) => !used.has(id));
  if (empty.length) await supabase.from("ads").delete().in("id", empty);
}

async function insertVersion(
  supabase: Supabase,
  adId: string,
  contentType: keyof typeof VIDEO_TYPES,
  size: number,
  fileName: string,
) {
  const versionId = crypto.randomUUID();
  // Two uploads racing for the same number hit the unique constraint; one retry is enough.
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data: last } = await supabase
      .from("versions")
      .select("number")
      .eq("ad_id", adId)
      .order("number", { ascending: false })
      .limit(1);
    const { error } = await supabase.from("versions").insert({
      id: versionId,
      ad_id: adId,
      number: (last?.[0]?.number ?? 0) + 1,
      video_key: videoKey(adId, versionId, contentType),
      content_type: contentType,
      size_bytes: size,
      file_name: fileName,
    });
    if (!error) return { versionId, key: videoKey(adId, versionId, contentType) };
    if (error.code !== "23505") throw new Error(error.message);
  }
  throw new Error("Could not allocate a version number");
}

export async function POST(request: NextRequest) {
  const auth = await authenticate();
  if (!auth) return jsonError("Not signed in", 401);
  const { supabase, user } = auth;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Invalid upload request", 400);
  const body = parsed.data;
  if (body.size > maxUploadBytes()) {
    return jsonError(`File is larger than ${process.env.MAX_UPLOAD_MB} MB`, 413);
  }

  after(() => purgeStaleUploads(supabase, user.id).catch(() => {}));

  let adId: string;
  let createdAd = false;
  if (body.mode === "new") {
    const { data, error } = await supabase
      .from("ads")
      .insert({ title: body.title, status: body.status, collection_id: body.collectionId ?? null })
      .select("id")
      .single();
    if (error) return jsonError("Could not create the ad", 500);
    adId = data.id;
    createdAd = true;
  } else {
    const { data } = await supabase.from("ads").select("id").eq("id", body.adId).maybeSingle();
    if (!data) return jsonError("Ad not found", 404);
    adId = data.id;
  }

  try {
    const { versionId, key } = await insertVersion(supabase, adId, body.contentType, body.size, body.filename);
    const uploadUrl = await presignPut(key, body.contentType);
    return NextResponse.json({
      adId,
      versionId,
      uploadUrl,
      headers: { "Content-Type": body.contentType },
    });
  } catch {
    if (createdAd) await supabase.from("ads").delete().eq("id", adId);
    return jsonError("Could not start the upload", 500);
  }
}
