import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authenticate, jsonError } from "@/lib/api";
import { objectSize } from "@/lib/r2";

const bodySchema = z.object({
  versionId: z.uuid(),
  durationSec: z.number().min(0).max(24 * 60 * 60),
  thumbPath: z.string().optional(),
});

export async function POST(request: NextRequest) {
  const auth = await authenticate();
  if (!auth) return jsonError("Not signed in", 401);
  const { supabase, user } = auth;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Invalid request", 400);
  const { versionId, durationSec, thumbPath } = parsed.data;

  const { data: version } = await supabase
    .from("versions")
    .select("id, ad_id, number, video_key, size_bytes")
    .eq("id", versionId)
    .eq("created_by", user.id)
    .is("ready_at", null)
    .maybeSingle();
  if (!version) return jsonError("No pending upload with that id", 404);

  const size = await objectSize(version.video_key);
  if (size === null) return jsonError("The video was not uploaded", 409);
  if (version.size_bytes !== null && size !== version.size_bytes) {
    return jsonError("The uploaded file is not the size that was announced", 409);
  }

  const { error } = await supabase
    .from("versions")
    .update({
      ready_at: new Date().toISOString(),
      size_bytes: size,
      duration_sec: durationSec,
      // Only the path this version is allowed to use.
      thumb_path: thumbPath === `thumbs/${versionId}.jpg` ? thumbPath : null,
    })
    .eq("id", versionId);
  if (error) return jsonError("Could not finish the upload", 500);

  return NextResponse.json({ adId: version.ad_id, number: version.number });
}
