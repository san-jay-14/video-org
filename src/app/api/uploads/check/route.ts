import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authenticate, jsonError } from "@/lib/api";
import { findNameMatches } from "@/lib/file-name";

const querySchema = z.object({ name: z.string().min(1).max(255) });

/** Ads that look like the file about to be uploaded, so the dialog can offer a new version instead. */
export async function GET(request: NextRequest) {
  const auth = await authenticate();
  if (!auth) return jsonError("Not signed in", 401);

  const parsed = querySchema.safeParse({ name: request.nextUrl.searchParams.get("name") });
  if (!parsed.success) return jsonError("Invalid request", 400);

  const { data, error } = await auth.supabase.from("ads").select("id, title, versions(number, file_name, ready_at)");
  if (error) return jsonError("Could not check for duplicates", 500);

  return NextResponse.json({ matches: findNameMatches(parsed.data.name, data) }, { headers: { "Cache-Control": "private, no-store" } });
}
