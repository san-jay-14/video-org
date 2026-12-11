import { describe, expect, test } from "vitest";
import { filterPeople, findMentionQuery, insertMention, splitMentions } from "@/lib/mentions";

describe("findMentionQuery", () => {
  test("finds the word after an @ at the caret", () => {
    expect(findMentionQuery("hello @sa", 9)).toEqual({ start: 6, query: "sa" });
    expect(findMentionQuery("@", 1)).toEqual({ start: 0, query: "" });
    expect(findMentionQuery("see\n@mar", 8)).toEqual({ start: 4, query: "mar" });
  });

  test("ignores an @ inside a word such as an email address", () => {
    expect(findMentionQuery("mail me at a@b", 14)).toBeNull();
  });

  test("closes once the word ends", () => {
    expect(findMentionQuery("@sanjay is great", 16)).toBeNull();
    expect(findMentionQuery("@sanjay ", 8)).toBeNull();
  });

  test("looks only at text before the caret", () => {
    expect(findMentionQuery("@sanjay", 3)).toEqual({ start: 0, query: "sa" });
    expect(findMentionQuery("no mention", 5)).toBeNull();
  });
});

describe("filterPeople", () => {
  const names = ["Sanjay Kumar", "marc", "Admin"];
  test("matches the start of the name or of any word, ignoring case", () => {
    expect(filterPeople(names, "")).toEqual(names);
    expect(filterPeople(names, "SA")).toEqual(["Sanjay Kumar"]);
    expect(filterPeople(names, "ku")).toEqual(["Sanjay Kumar"]);
    expect(filterPeople(names, "ma")).toEqual(["marc"]);
    expect(filterPeople(names, "x")).toEqual([]);
  });
});

describe("insertMention", () => {
  test("keeps one space after the name and puts the caret after it", () => {
    const text = "hi @sa there";
    expect(insertMention(text, findMentionQuery(text, 6)!, 6, "Sanjay")).toEqual({ text: "hi @Sanjay there", caret: 11 });
    const end = "hi @sa";
    expect(insertMention(end, findMentionQuery(end, 6)!, 6, "Sanjay")).toEqual({ text: "hi @Sanjay ", caret: 11 });
  });
});

describe("splitMentions", () => {
  test("marks only real teammates", () => {
    expect(splitMentions("@marc fix this, cc @nobody", ["marc", "sanjay"])).toEqual([
      { text: "@marc", mention: true },
      { text: " fix this, cc @nobody", mention: false },
    ]);
  });

  test("handles names with spaces and prefers the longest match", () => {
    expect(splitMentions("ask @Sanjay Kumar or @Sanjay", ["Sanjay", "Sanjay Kumar"])).toEqual([
      { text: "ask ", mention: false },
      { text: "@Sanjay Kumar", mention: true },
      { text: " or ", mention: false },
      { text: "@Sanjay", mention: true },
    ]);
  });

  test("is case-insensitive, needs a word boundary and ignores emails", () => {
    expect(splitMentions("@MARC!", ["marc"])).toEqual([
      { text: "@MARC", mention: true },
      { text: "!", mention: false },
    ]);
    expect(splitMentions("@marcus", ["marc"])).toEqual([{ text: "@marcus", mention: false }]);
    expect(splitMentions("x@marc.com", ["marc"])).toEqual([{ text: "x@marc.com", mention: false }]);
  });

  test("escapes characters that are special in a pattern", () => {
    expect(splitMentions("@a.b yes", ["a.b"])[0]).toEqual({ text: "@a.b", mention: true });
    expect(splitMentions("@axb", ["a.b"])).toEqual([{ text: "@axb", mention: false }]);
  });

  test("returns the text untouched when there is nothing to match", () => {
    expect(splitMentions("plain", ["marc"])).toEqual([{ text: "plain", mention: false }]);
    expect(splitMentions("@marc", [])).toEqual([{ text: "@marc", mention: false }]);
  });
});
