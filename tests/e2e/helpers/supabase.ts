import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

export const anonClient = () => createClient(url, anonKey, noSession);

/** Bypasses RLS. Tests only, never imported from src/. */
export const serviceClient = () => createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, noSession);

export async function signedInClient(email: string, password: string) {
  const client: SupabaseClient = anonClient();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user) throw new Error(`sign-in failed for ${email}: ${error?.message}`);
  return { client, userId: data.user.id };
}

export const e2eUser = () => signedInClient(process.env.E2E_EMAIL!, process.env.E2E_PASSWORD!);

/** Runs SQL through the Management API (read-only checks on the schema). */
export async function sql<T = Record<string, unknown>>(query: string): Promise<T[]> {
  const res = await fetch(
    `https://api.supabase.com/v1/projects/${process.env.SUPABASE_PROJECT_REF}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query }),
    },
  );
  if (!res.ok) throw new Error(`SQL failed: HTTP ${res.status}`);
  return res.json();
}
