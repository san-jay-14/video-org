import { describe, expect, test } from "vitest";
import { commentsReducer, selectThreads, type Comment } from "@/lib/comments-reducer";

const make = (overrides: Partial<Comment> & { id: string }): Comment => ({
  versionId: "v1",
  parentId: null,
  authorId: "u1",
  authorName: "Marc",
  body: "note",
  timestampSec: 1,
  framePath: null,
  frameUrl: null,
  resolved: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  status: "saved",
  ...overrides,
});

const ids = (state: Comment[]) => selectThreads(state).map((t) => t.comment.id);

describe("commentsReducer", () => {
  test("optimistic add shows the comment as pending", () => {
    const state = commentsReducer([], { type: "add", comment: make({ id: "a", status: "pending" }) });
    expect(state).toHaveLength(1);
    expect(state[0].status).toBe("pending");
  });

  test("server confirm by the same id marks it saved without duplicating", () => {
    let state = commentsReducer([], { type: "add", comment: make({ id: "a", status: "pending" }) });
    state = commentsReducer(state, { type: "confirm", id: "a" });
    expect(state).toHaveLength(1);
    expect(state[0].status).toBe("saved");
  });

  test("failure then retry goes failed, then pending again", () => {
    let state = commentsReducer([], { type: "add", comment: make({ id: "a", status: "pending" }) });
    state = commentsReducer(state, { type: "fail", id: "a" });
    expect(state[0].status).toBe("failed");
    state = commentsReducer(state, { type: "retry", id: "a" });
    expect(state[0].status).toBe("pending");
  });

  test("a realtime insert of an unknown id is added as saved", () => {
    const state = commentsReducer([], { type: "upsert", comment: make({ id: "x", authorName: "Sanjay" }) });
    expect(state).toHaveLength(1);
    expect(state[0]).toMatchObject({ id: "x", status: "saved", authorName: "Sanjay" });
  });

  test("the realtime echo of a comment we already have does not duplicate it", () => {
    const optimistic = make({ id: "a", status: "pending", frameUrl: "blob:local", framePath: "frames/v1/a.jpg" });
    let state = commentsReducer([], { type: "add", comment: optimistic });
    state = commentsReducer(state, {
      type: "upsert",
      comment: make({ id: "a", framePath: "frames/v1/a.jpg", frameUrl: null }),
    });
    expect(state).toHaveLength(1);
    expect(state[0].status).toBe("saved");
    expect(state[0].frameUrl).toBe("blob:local");
  });

  test("an echo with a different frame path drops the stale local frame url", () => {
    const state = commentsReducer([make({ id: "a", framePath: "old.jpg", frameUrl: "blob:old" })], {
      type: "upsert",
      comment: make({ id: "a", framePath: "new.jpg" }),
    });
    expect(state[0].frameUrl).toBeNull();
  });

  test("upsert applies a remote edit and resolve", () => {
    const state = commentsReducer([make({ id: "a", body: "old" })], {
      type: "upsert",
      comment: make({ id: "a", body: "new", resolved: true }),
    });
    expect(state[0]).toMatchObject({ body: "new", resolved: true });
  });

  test("patch changes only the given fields", () => {
    const state = commentsReducer([make({ id: "a", body: "old" })], { type: "patch", id: "a", patch: { resolved: true } });
    expect(state[0]).toMatchObject({ body: "old", resolved: true });
  });

  test("patching an unknown id changes nothing", () => {
    const before = [make({ id: "a" })];
    expect(commentsReducer(before, { type: "patch", id: "zzz", patch: { resolved: true } })).toBe(before);
  });

  test("remove deletes the comment", () => {
    const state = commentsReducer([make({ id: "a" }), make({ id: "b" })], { type: "remove", id: "a" });
    expect(state.map((c) => c.id)).toEqual(["b"]);
  });

  test("removing a parent deletes its replies", () => {
    const start = [make({ id: "p" }), make({ id: "r1", parentId: "p", timestampSec: null }), make({ id: "other" })];
    const state = commentsReducer(start, { type: "remove", id: "p" });
    expect(state.map((c) => c.id)).toEqual(["other"]);
  });

  test("removing an unknown id is a no-op", () => {
    const before = [make({ id: "a" })];
    expect(commentsReducer(before, { type: "remove", id: "zzz" })).toBe(before);
  });

  test("sync replaces saved comments but keeps local pending and failed ones", () => {
    const local = [
      make({ id: "saved-gone" }),
      make({ id: "saved-stays", body: "old" }),
      make({ id: "pending", status: "pending" }),
      make({ id: "failed", status: "failed" }),
    ];
    const state = commentsReducer(local, {
      type: "sync",
      comments: [make({ id: "saved-stays", body: "fresh" }), make({ id: "new-remote" })],
    });
    expect(state.map((c) => c.id).sort()).toEqual(["failed", "new-remote", "pending", "saved-stays"]);
    expect(state.find((c) => c.id === "saved-stays")!.body).toBe("fresh");
  });

  test("sync keeps a known local frame url for the same path", () => {
    const state = commentsReducer([make({ id: "a", framePath: "f.jpg", frameUrl: "blob:local" })], {
      type: "sync",
      comments: [make({ id: "a", framePath: "f.jpg" })],
    });
    expect(state[0].frameUrl).toBe("blob:local");
  });
});

describe("selectThreads", () => {
  test("sorts top-level comments by timestamp, then created time", () => {
    const state = [
      make({ id: "late", timestampSec: 9 }),
      make({ id: "b", timestampSec: 3, createdAt: "2026-01-01T00:00:05.000Z" }),
      make({ id: "a", timestampSec: 3, createdAt: "2026-01-01T00:00:01.000Z" }),
      make({ id: "early", timestampSec: 1 }),
    ];
    expect(ids(state)).toEqual(["early", "a", "b", "late"]);
  });

  test("puts general notes (no time) after timed notes, oldest first", () => {
    const state = [
      make({ id: "g2", timestampSec: null, createdAt: "2026-01-01T00:00:09.000Z" }),
      make({ id: "late", timestampSec: 50 }),
      make({ id: "g1", timestampSec: null, createdAt: "2026-01-01T00:00:02.000Z" }),
      make({ id: "zero", timestampSec: 0 }),
    ];
    expect(ids(state)).toEqual(["zero", "late", "g1", "g2"]);
  });

  test("places replies under their parent, oldest first", () => {
    const state = [
      make({ id: "r2", parentId: "p", timestampSec: null, createdAt: "2026-01-01T00:00:09.000Z" }),
      make({ id: "p", timestampSec: 4 }),
      make({ id: "r1", parentId: "p", timestampSec: null, createdAt: "2026-01-01T00:00:02.000Z" }),
    ];
    const [thread] = selectThreads(state);
    expect(thread.comment.id).toBe("p");
    expect(thread.replies.map((r) => r.id)).toEqual(["r1", "r2"]);
  });

  test("ignores replies whose parent is missing", () => {
    expect(selectThreads([make({ id: "r", parentId: "gone", timestampSec: null })])).toEqual([]);
  });

  test("keeps the same replies array between calls when nothing in the thread changed", () => {
    const p = make({ id: "p" });
    const r = make({ id: "r", parentId: "p", timestampSec: null });
    const first = selectThreads([p, r]);
    const second = selectThreads([p, r, make({ id: "elsewhere", timestampSec: 8 })]);
    expect(second[0].replies).toBe(first[0].replies);
  });
});
