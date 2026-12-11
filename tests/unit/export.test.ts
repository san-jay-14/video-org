import { describe, expect, test } from "vitest";
import type { Comment } from "@/lib/comments-reducer";
import { exportClaudePrompt, exportPlainText, exportThreads, type ExportInput } from "@/lib/export";

const make = (overrides: Partial<Comment> & { id: string }): Comment => ({
  versionId: "v1",
  parentId: null,
  authorId: "u",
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

const comments: Comment[] = [
  make({ id: "b", authorName: "Sanjay", body: "Hook feels slow, cut the first second.", timestampSec: 12 }),
  make({ id: "a", authorName: "Marc", body: "The logo is cut off at the bottom.", timestampSec: 7.4 }),
  make({
    id: "r",
    parentId: "a",
    authorName: "Sanjay",
    body: "Agreed, scale it to 90%.",
    timestampSec: null,
    createdAt: "2026-01-01T00:01:00.000Z",
  }),
];

const input = (overrides: Partial<ExportInput> = {}): ExportInput => ({
  title: "Hook test",
  version: 2,
  status: "in_progress",
  durationSec: 15,
  comments,
  includeResolved: false,
  now: new Date(2026, 2, 5, 9, 4),
  ...overrides,
});

describe("exportPlainText", () => {
  test("matches the spec format exactly", () => {
    expect(exportPlainText(input())).toBe(
      [
        "Hook test (v2)",
        "Status: In progress",
        "Notes: 2 (2 open)",
        "Exported 2026-03-05 09:04",
        "",
        "[0:07] Marc: The logo is cut off at the bottom.",
        "    Reply, Sanjay: Agreed, scale it to 90%.",
        "[0:12] Sanjay: Hook feels slow, cut the first second.",
      ].join("\n"),
    );
  });

  test("indents the lines of a multi-line body by four spaces, replies by eight", () => {
    const text = exportPlainText(
      input({
        comments: [
          make({ id: "a", body: "First line\nSecond line", timestampSec: 3 }),
          make({ id: "r", parentId: "a", authorName: "Sanjay", body: "Reply one\nReply two", timestampSec: null }),
        ],
      }),
    );
    expect(text.split("\n").slice(5)).toEqual([
      "[0:03] Marc: First line",
      "    Second line",
      "    Reply, Sanjay: Reply one",
      "        Reply two",
    ]);
  });

  test("leaves resolved notes out unless asked, and counts them", () => {
    const withResolved = [...comments, make({ id: "c", body: "Fixed already", timestampSec: 2, resolved: true })];
    const without = exportPlainText(input({ comments: withResolved }));
    expect(without).not.toContain("Fixed already");
    expect(without).toContain("Notes: 2 (2 open)");

    const included = exportPlainText(input({ comments: withResolved, includeResolved: true }));
    expect(included).toContain("Notes: 3 (2 open)");
    expect(included.indexOf("Fixed already")).toBeLessThan(included.indexOf("[0:07]"));
  });

  test("drops replies of a resolved note that is left out", () => {
    const text = exportPlainText(
      input({ comments: comments.map((c) => (c.id === "a" ? { ...c, resolved: true } : c)) }),
    );
    expect(text).not.toContain("logo");
    expect(text).not.toContain("Agreed");
  });

  test("writes general notes as [General] after the timed notes", () => {
    const text = exportPlainText(
      input({ comments: [make({ id: "g", authorName: "Sanjay", body: "Overall pacing is good", timestampSec: null }), ...comments] }),
    );
    expect(text).toContain("Notes: 3 (3 open)");
    expect(text.split("\n").slice(-1)[0]).toBe("[General] Sanjay: Overall pacing is good");
  });

  test("formats timecodes of an hour or more as h:mm:ss", () => {
    const text = exportPlainText(input({ comments: [make({ id: "a", timestampSec: 3605 })] }));
    expect(text).toContain("[1:00:05] Marc: note");
  });

  test("ignores notes that were never saved", () => {
    const text = exportPlainText(input({ comments: [...comments, make({ id: "p", body: "Unsent", status: "pending" })] }));
    expect(text).not.toContain("Unsent");
  });

  test("sorts notes at the same time by when they were written", () => {
    const text = exportPlainText(
      input({
        comments: [
          make({ id: "late", body: "later", timestampSec: 4, createdAt: "2026-01-01T00:00:09.000Z" }),
          make({ id: "early", body: "earlier", timestampSec: 4, createdAt: "2026-01-01T00:00:01.000Z" }),
        ],
      }),
    );
    expect(text.indexOf("earlier")).toBeLessThan(text.indexOf("later"));
  });

  test("with no notes there is a header and nothing under it", () => {
    expect(exportPlainText(input({ comments: [] })).split("\n")).toEqual([
      "Hook test (v2)",
      "Status: In progress",
      "Notes: 0 (0 open)",
      "Exported 2026-03-05 09:04",
      "",
    ]);
    expect(exportThreads(input({ comments: [] }))).toEqual([]);
  });
});

describe("exportClaudePrompt", () => {
  test("matches the spec format exactly", () => {
    expect(exportClaudePrompt(input())).toBe(
      [
        "You are helping me revise an AI-generated video ad.",
        "",
        "Ad: Hook test, version 2, length 0:15",
        "Below are my team's review notes in timeline order. Each has a timestamp and may include replies.",
        "",
        "<review_notes>",
        "[0:07] Marc: The logo is cut off at the bottom.",
        "  Reply, Sanjay: Agreed, scale it to 90%.",
        "[0:12] Sanjay: Hook feels slow, cut the first second.",
        "</review_notes>",
        "",
        "For each note: (1) say which part of the video it refers to, (2) propose the specific change to make to the generation prompt or edit, (3) flag any notes that conflict. Only address what the notes ask for; do not suggest unrelated changes. Finish with one consolidated revision brief I can paste straight into my video generation tool.",
      ].join("\n"),
    );
  });

  test("indents multi-line bodies under their note", () => {
    const text = exportClaudePrompt(input({ comments: [make({ id: "a", body: "One\nTwo", timestampSec: 3 })] }));
    expect(text).toContain("[0:03] Marc: One\n  Two\n</review_notes>");
  });

  test("respects the resolved filter", () => {
    const resolved = [make({ id: "a", body: "Done", resolved: true })];
    expect(exportClaudePrompt(input({ comments: resolved }))).not.toContain("Done");
    expect(exportClaudePrompt(input({ comments: resolved, includeResolved: true }))).toContain("Done");
  });
});
