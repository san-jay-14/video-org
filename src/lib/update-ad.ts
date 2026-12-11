import type { Database } from "@/lib/db-types";
import { getBrowserClient } from "@/lib/supabase/browser";

type AdChanges = Database["public"]["Tables"]["ads"]["Update"];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Saves a change to an ad. A dropped connection or an expired session is retried once,
 * because both are common on a laptop that has been asleep. Returns null on success,
 * otherwise a sentence that says what went wrong.
 */
export async function updateAd(id: string, changes: AdChanges): Promise<string | null> {
  const supabase = getBrowserClient();
  let last: { message: string; code?: string; status: number } | null = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    const { error, status } = await supabase.from("ads").update(changes).eq("id", id);
    if (!error) return null;
    last = { message: error.message, code: error.code, status };

    const offline = status === 0;
    const expired = status === 401 || /jwt/i.test(error.message);
    if (!offline && !expired) break;
    if (expired) await supabase.auth.refreshSession();
    else await wait(600);
  }

  if (last!.status === 0) return "Could not reach the server. Check your connection and try again.";
  if (last!.code === "23503") return "That collection no longer exists. Reload the page.";
  if (last!.status === 401 || last!.status === 403) return "You are signed out. Reload the page and sign in again.";
  return `Could not save the change: ${last!.message}`;
}
