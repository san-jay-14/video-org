export type CommentStatus = "saved" | "pending" | "failed";

export type Comment = {
  id: string;
  versionId: string;
  parentId: string | null;
  authorId: string;
  authorName: string;
  body: string;
  timestampSec: number | null;
  framePath: string | null;
  /** Signed URL, or a blob: URL while our own frame is still uploading. */
  frameUrl: string | null;
  resolved: boolean;
  createdAt: string;
  updatedAt: string;
  /** Local only: whether the server has this comment yet. */
  status: CommentStatus;
};

export type CommentsAction =
  | { type: "add"; comment: Comment }
  | { type: "confirm"; id: string }
  | { type: "fail"; id: string }
  | { type: "retry"; id: string }
  | { type: "upsert"; comment: Comment }
  | { type: "patch"; id: string; patch: Partial<Pick<Comment, "body" | "resolved" | "frameUrl">> }
  | { type: "remove"; id: string }
  | { type: "sync"; comments: Comment[] };

const setStatus = (state: Comment[], id: string, status: CommentStatus) =>
  state.map((c) => (c.id === id && c.status !== status ? { ...c, status } : c));

/** Keeps a local blob url while the server row still points at the same frame. */
const mergeFrame = (incoming: Comment, existing?: Comment): Comment =>
  existing && existing.framePath === incoming.framePath && existing.frameUrl && !incoming.frameUrl
    ? { ...incoming, frameUrl: existing.frameUrl }
    : incoming;

export function commentsReducer(state: Comment[], action: CommentsAction): Comment[] {
  switch (action.type) {
    case "add":
      return state.some((c) => c.id === action.comment.id) ? state : [...state, action.comment];

    case "confirm":
      return setStatus(state, action.id, "saved");
    case "fail":
      return setStatus(state, action.id, "failed");
    case "retry":
      return setStatus(state, action.id, "pending");

    case "upsert": {
      const incoming = { ...action.comment, status: "saved" as const };
      const existing = state.find((c) => c.id === incoming.id);
      if (!existing) return [...state, incoming];
      return state.map((c) => (c.id === incoming.id ? mergeFrame(incoming, existing) : c));
    }

    case "patch":
      return state.some((c) => c.id === action.id)
        ? state.map((c) => (c.id === action.id ? { ...c, ...action.patch } : c))
        : state;

    case "remove":
      return state.some((c) => c.id === action.id)
        ? state.filter((c) => c.id !== action.id && c.parentId !== action.id)
        : state;

    case "sync": {
      const local = new Map(state.map((c) => [c.id, c]));
      const server = new Set(action.comments.map((c) => c.id));
      const fromServer = action.comments.map((c) => mergeFrame({ ...c, status: "saved" }, local.get(c.id)));
      // Comments that haven't reached the server yet must survive a refetch.
      const unsent = state.filter((c) => c.status !== "saved" && !server.has(c.id));
      return [...fromServer, ...unsent];
    }
  }
}

export type Thread = { comment: Comment; replies: Comment[] };

const byCreated = (a: Comment, b: Comment) => a.createdAt.localeCompare(b.createdAt);

/** Notes pinned to a moment come first in timeline order; general notes (no time) follow, oldest first. */
const byTimeline = (a: Comment, b: Comment) => {
  if (a.timestampSec === null || b.timestampSec === null) {
    return a.timestampSec === b.timestampSec ? byCreated(a, b) : a.timestampSec === null ? 1 : -1;
  }
  return a.timestampSec - b.timestampSec || byCreated(a, b);
};

/** Replies arrays are reused while a thread is unchanged, so memoised rows can skip re-rendering. */
const replyCache = new WeakMap<Comment, Comment[]>();

export function selectThreads(state: Comment[]): Thread[] {
  const topLevel = state
    .filter((c) => c.parentId === null)
    .sort(byTimeline);

  return topLevel.map((comment) => {
    const replies = state.filter((c) => c.parentId === comment.id).sort(byCreated);
    const cached = replyCache.get(comment);
    const same = cached && cached.length === replies.length && cached.every((r, i) => r === replies[i]);
    if (same) return { comment, replies: cached };
    replyCache.set(comment, replies);
    return { comment, replies };
  });
}
