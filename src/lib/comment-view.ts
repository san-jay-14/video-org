import type { Comment, Thread } from "./comments-reducer";

export type ViewFilter = "open" | "all" | "resolved" | "mine" | "mentions" | "frames" | "general";
export type ViewSort = "time" | "newest";

export const FILTERS: { value: ViewFilter; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "all", label: "All" },
  { value: "resolved", label: "Resolved" },
  { value: "mine", label: "Mine" },
  { value: "mentions", label: "Mentions me" },
  { value: "frames", label: "With a frame" },
  { value: "general", label: "General" },
];

export const SORTS: { value: ViewSort; label: string }[] = [
  { value: "time", label: "Timeline" },
  { value: "newest", label: "Newest first" },
];

export const isFilter = (value: string): value is ViewFilter => FILTERS.some((f) => f.value === value);
export const isSort = (value: string): value is ViewSort => SORTS.some((s) => s.value === value);

const TAG = /(?<![\w#])#([a-z][\w-]{1,24})/gi;

/** The #tags in a note, lower case, each once. */
export function tagsIn(body: string) {
  return [...new Set([...body.matchAll(TAG)].map((m) => m[1].toLowerCase()))];
}

/** Every tag used in the thread list with how many notes carry it, most used first. */
export function tagCounts(threads: Thread[]) {
  const counts = new Map<string, number>();
  for (const { comment, replies } of threads) {
    for (const c of [comment, ...replies]) for (const tag of tagsIn(c.body)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

const mentions = (body: string, name: string) => !!name && body.toLowerCase().includes(`@${name.toLowerCase()}`);

type Who = { id: string; name: string };

function inFilter(thread: Thread, filter: ViewFilter, me: Who) {
  const { comment, replies } = thread;
  const all = [comment, ...replies];
  switch (filter) {
    case "open":
      return !comment.resolved;
    case "all":
      return true;
    case "resolved":
      return comment.resolved;
    case "mine":
      return all.some((c) => c.authorId === me.id);
    case "mentions":
      return all.some((c) => c.authorId !== me.id && mentions(c.body, me.name));
    case "frames":
      return !!comment.framePath;
    case "general":
      return comment.timestampSec === null;
  }
}

/** Matches the words in the query against the note, its replies, who wrote them and the time they point at. */
function matches(thread: Thread, query: string, timecode: (seconds: number) => string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const { comment, replies } = thread;
  const haystack = [comment, ...replies]
    .map((c) => `${c.body} ${c.authorName}`)
    .concat(comment.timestampSec === null ? "general" : timecode(comment.timestampSec))
    .join("\n")
    .toLowerCase();
  return words.every((word) => haystack.includes(word));
}

export type View = { filter: ViewFilter; sort: ViewSort; query: string };

export function selectView(threads: Thread[], view: View, me: Who, timecode: (seconds: number) => string): Thread[] {
  const shown = threads.filter((t) => inFilter(t, view.filter, me) && matches(t, view.query, timecode));
  if (view.sort === "time") return shown;
  return [...shown].sort((a, b) => b.comment.createdAt.localeCompare(a.comment.createdAt));
}

/** Where a step of -1 or +1 from the given time lands among the pinned notes: the previous or next one. */
export function neighbourTime(times: number[], now: number, direction: -1 | 1): number | null {
  const sorted = [...new Set(times)].sort((a, b) => a - b);
  // A note under the playhead counts as already visited, so stepping always moves.
  const found = direction === 1 ? sorted.find((t) => t > now + 0.25) : [...sorted].reverse().find((t) => t < now - 0.25);
  return found ?? null;
}

export const isFromOthers = (c: Comment, meId: string) => c.authorId !== meId;
