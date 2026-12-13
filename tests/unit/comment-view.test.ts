import { describe, expect, test } from "vitest";
import { neighbourTime, selectView, tagCounts, tagsIn, type View } from "@/lib/comment-view";
import { selectThreads, type Comment } from "@/lib/comments-reducer";
import { formatTimecode } from "@/lib/timecode";

const make = (overrides: Partial<Comment> & { id: string }): Comment => ({
  versionId: "v1",
  parentId: null,
  authorId: "other",
  authorName: "Marc Dupont",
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

const me = { id: "me", name: "Sanjay" };
const pick = (comments: Comment[], view: Partial<View>) =>
  selectView(selectThreads(comments), { filter: "all", sort: "time", query: "", ...view }, me, formatTimecode).map((t) => t.comment.id);

const sample = [
  make({ id: "a", body: "Logo is cut off #brand", timestampSec: 3 }),
  make({ id: "b", body: "Please check this @Sanjay", timestampSec: 8, authorId: "other", resolved: true }),
  make({ id: "c", body: "Voice is quiet", timestampSec: null, authorId: "me", authorName: "Sanjay", createdAt: "2026-01-02T00:00:00.000Z" }),
  make({ id: "d", body: "Good", timestampSec: 12, framePath: "frames/v1/d.jpg" }),
  make({ id: "r", parentId: "a", body: "Fixed in v2", authorId: "me", authorName: "Sanjay" }),
];

describe("selectView filters", () => {
  test("open hides resolved threads, all and resolved split them", () => {
    expect(pick(sample, { filter: "open" })).toEqual(["a", "d", "c"]);
    expect(pick(sample, { filter: "resolved" })).toEqual(["b"]);
    expect(pick(sample, { filter: "all" })).toEqual(["a", "b", "d", "c"]);
  });

  test("mine counts a reply written by me", () => {
    expect(pick(sample, { filter: "mine" })).toEqual(["a", "c"]);
  });

  test("mentions me finds other people's notes that name me, not my own", () => {
    expect(pick(sample, { filter: "mentions" })).toEqual(["b"]);
  });

  test("frames and general", () => {
    expect(pick(sample, { filter: "frames" })).toEqual(["d"]);
    expect(pick(sample, { filter: "general" })).toEqual(["c"]);
  });
});

describe("selectView search", () => {
  test("every word must match, in any order, in notes, replies, authors or the time", () => {
    expect(pick(sample, { query: "cut logo" })).toEqual(["a"]);
    expect(pick(sample, { query: "fixed" })).toEqual(["a"]);
    expect(pick(sample, { query: "marc" })).toEqual(["a", "b", "d"]);
    expect(pick(sample, { query: "0:08" })).toEqual(["b"]);
    expect(pick(sample, { query: "general" })).toEqual(["c"]);
    expect(pick(sample, { query: "nothing like this" })).toEqual([]);
  });

  test("a #tag search matches the tag", () => {
    expect(pick(sample, { query: "#brand" })).toEqual(["a"]);
  });

  test("newest first sorts by creation time", () => {
    expect(pick(sample, { sort: "newest" })[0]).toBe("c");
  });
});

describe("tags", () => {
  test("tagsIn finds each tag once, lower case, and ignores # inside words and numbers", () => {
    expect(tagsIn("Fix #Logo and #logo, item#3 and #12 and #audio-mix")).toEqual(["logo", "audio-mix"]);
  });

  test("tagCounts counts replies too and puts the most used first", () => {
    const counts = tagCounts(
      selectThreads([
        make({ id: "a", body: "#brand #audio" }),
        make({ id: "b", body: "#brand" }),
        make({ id: "r", parentId: "a", body: "#brand again" }),
      ]),
    );
    expect(counts).toEqual([
      { tag: "brand", count: 3 },
      { tag: "audio", count: 1 },
    ]);
  });
});

describe("neighbourTime", () => {
  const times = [3, 8, 8, 12];
  test("steps forward and back over distinct times", () => {
    expect(neighbourTime(times, 0, 1)).toBe(3);
    expect(neighbourTime(times, 3, 1)).toBe(8);
    expect(neighbourTime(times, 8, 1)).toBe(12);
    expect(neighbourTime(times, 8, -1)).toBe(3);
  });

  test("a note at the playhead counts as visited, and the ends return null", () => {
    expect(neighbourTime(times, 3.1, 1)).toBe(8);
    expect(neighbourTime(times, 12, 1)).toBeNull();
    expect(neighbourTime(times, 3, -1)).toBeNull();
    expect(neighbourTime([], 5, 1)).toBeNull();
  });
});
