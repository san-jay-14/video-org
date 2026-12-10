import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const jsonError = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Signed-in user plus a Supabase client scoped to them (RLS applies). */
export async function authenticate() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? { supabase, user } : null;
}
