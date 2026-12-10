import { getBrowserClient } from "@/lib/supabase/browser";

const cache = new Map<string, string>();

/** Signs frame paths in one batch and remembers the result for the session. */
export async function signFrameUrls(paths: (string | null)[]): Promise<Record<string, string>> {
  const wanted = [...new Set(paths.filter((p): p is string => !!p))];
  const missing = wanted.filter((p) => !cache.has(p));
  if (missing.length) {
    const { data } = await getBrowserClient().storage.from("frames").createSignedUrls(missing, 3600);
    data?.forEach((item) => item.path && item.signedUrl && cache.set(item.path, item.signedUrl));
  }
  return Object.fromEntries(wanted.filter((p) => cache.has(p)).map((p) => [p, cache.get(p)!]));
}
