import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authenticate, jsonError } from "@/lib/api";
import { presignGet } from "@/lib/r2";

export async function GET(_request: NextRequest, ctx: RouteContext<"/api/videos/[versionId]/url">) {
  const auth = await authenticate();
  if (!auth) return jsonError("Not signed in", 401);

  const versionId = z.uuid().safeParse((await ctx.params).versionId);
  if (!versionId.success) return jsonError("Invalid version", 400);

  // Reading through the user's RLS-scoped client is the access check.
  const { data: version } = await auth.supabase
    .from("versions")
    .select("video_key")
    .eq("id", versionId.data)
    .not("ready_at", "is", null)
    .maybeSingle();
  if (!version) return jsonError("Version not found", 404);

  return NextResponse.json(
    { url: await presignGet(version.video_key) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
