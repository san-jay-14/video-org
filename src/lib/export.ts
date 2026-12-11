import { selectThreads, type Comment, type Thread } from "@/lib/comments-reducer";
import { statusLabel, type AdStatus } from "@/lib/status";
import { formatTimecode } from "@/lib/timecode";

export type ExportInput = {
  title: string;
  version: number;
  status: AdStatus;
  durationSec: number;
  comments: Comment[];
  includeResolved: boolean;
  now: Date;
};

const pad = (n: number) => String(n).padStart(2, "0");
const stamp = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** Saved top-level notes in timeline order; replies stay with their note. */
export function exportThreads({ comments, includeResolved }: Pick<ExportInput, "comments" | "includeResolved">): Thread[] {
  return selectThreads(comments.filter((c) => c.status === "saved")).filter((t) => includeResolved || !t.comment.resolved);
}

/** First line carries the prefix; every following line of the body is indented. */
function lines(prefix: string, body: string, indent: string, continuation: string) {
  const [first, ...rest] = body.split("\n");
  return [`${indent}${prefix}${first}`, ...rest.map((line) => `${continuation}${line}`)];
}

function notes(threads: Thread[], noteContinuation: string, replyIndent: string, replyContinuation: string) {
  return threads.flatMap(({ comment, replies }) => [
    ...lines(`[${comment.timestampSec === null ? "General" : formatTimecode(comment.timestampSec)}] ${comment.authorName}: `, comment.body, "", noteContinuation),
    ...replies.flatMap((r) => lines(`Reply, ${r.authorName}: `, r.body, replyIndent, replyContinuation)),
  ]);
}

export function exportPlainText(input: ExportInput) {
  const threads = exportThreads(input);
  const open = threads.filter((t) => !t.comment.resolved).length;
  return [
    `${input.title} (v${input.version})`,
    `Status: ${statusLabel(input.status)}`,
    `Notes: ${threads.length} (${open} open)`,
    `Exported ${stamp(input.now)}`,
    "",
    ...notes(threads, "    ", "    ", "        "),
  ].join("\n");
}

export function exportClaudePrompt(input: ExportInput) {
  const threads = exportThreads(input);
  return [
    "You are helping me revise an AI-generated video ad.",
    "",
    `Ad: ${input.title}, version ${input.version}, length ${formatTimecode(input.durationSec)}`,
    "Below are my team's review notes in timeline order. Each has a timestamp and may include replies.",
    "",
    "<review_notes>",
    ...notes(threads, "  ", "  ", "    "),
    "</review_notes>",
    "",
    "For each note: (1) say which part of the video it refers to, (2) propose the specific change to make to the generation prompt or edit, (3) flag any notes that conflict. Only address what the notes ask for; do not suggest unrelated changes. Finish with one consolidated revision brief I can paste straight into my video generation tool.",
  ].join("\n");
}
