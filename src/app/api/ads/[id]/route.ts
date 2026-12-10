import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authenticate, jsonError } from "@/lib/api";
import { deleteObjects } from "@/lib/r2";

export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/ads/[id]">) {
  const auth = await authenticate();
  if (!auth) return jsonError("Not signed in", 401);
  const { supabase } = auth;

  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return jsonError("Invalid ad", 400);

  const { data: versions } = await supabase.from("versions").select("id, video_key, thumb_path").eq("ad_id", id.data);
  if (!versions) return jsonError("Could not read the ad", 500);

  const versionIds = versions.map((v) => v.id);
  const { data: comments } = versionIds.length
    ? await supabase.from("comments").select("frame_path").in("version_id", versionIds).not("frame_path", "is", null)
    : { data: [] };
  const framePaths = [
    ...versions.map((v) => v.thumb_path),
    ...(comments ?? []).map((c) => c.frame_path),
  ].filter((p): p is string => !!p);

  // Files first: if R2 fails the ad stays and the delete can be retried.
  try {
    await deleteObjects(versions.map((v) => v.video_key));
    if (framePaths.length) await supabase.storage.from("frames").remove(framePaths);
  } catch {
    return jsonError("Could not delete the video files", 502);
  }

  const { error } = await supabase.from("ads").delete().eq("id", id.data);
  if (error) return jsonError("Could not delete the ad", 500);
  return NextResponse.json({ ok: true });
}
