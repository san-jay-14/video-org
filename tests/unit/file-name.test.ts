import { describe, expect, test } from "vitest";
import { findNameMatches, normalizeName } from "@/lib/file-name";

describe("normalizeName", () => {
  test.each([
    ["Hook test.mp4", "hook test"],
    ["Hook_Test-v2.MOV", "hook test"],
    ["hook test (1).webm", "hook test"],
    ["Hook test version 3.mp4", "hook test"],
    ["Hook test v2 copy.mp4", "hook test"],
    ["Hook test final.mp4", "hook test final"],
    ["  Spring.launch__v10  ", "spring launch"],
    ["v2.mp4", "v2"],
    ["", ""],
  ])("%s -> %s", (input, expected) => {
    expect(normalizeName(input)).toBe(expected);
  });

  test("keeps a number that is part of the name", () => {
    expect(normalizeName("Offer 2024.mp4")).toBe("offer 2024");
    expect(normalizeName("Variant 3 hook.mp4")).toBe("variant 3 hook");
  });
});

describe("findNameMatches", () => {
  const ready = "2026-01-01T00:00:00Z";
  const ads = [
    { id: "a", title: "Hook test", versions: [{ number: 1, file_name: "hook_test_v1.mp4", ready_at: ready }, { number: 2, file_name: null, ready_at: ready }] },
    { id: "b", title: "Founder story", versions: [{ number: 1, file_name: "founder.mov", ready_at: ready }] },
    { id: "c", title: "Hook test", versions: [{ number: 1, file_name: null, ready_at: null }] },
  ];

  test("matches a new version of an ad by its title", () => {
    expect(findNameMatches("Hook test v3.mp4", ads)).toEqual([{ adId: "a", title: "Hook test", latestVersion: 2, sameFile: false }]);
  });

  test("matches by an earlier upload's file name and flags the identical name", () => {
    expect(findNameMatches("hook_test_v1.mp4", ads)).toEqual([{ adId: "a", title: "Hook test", latestVersion: 2, sameFile: true }]);
    expect(findNameMatches("founder.mov", ads)[0]).toMatchObject({ adId: "b", sameFile: true });
    expect(findNameMatches("Founder (1).mov", ads)[0]).toMatchObject({ adId: "b", sameFile: false });
  });

  test("ignores ads with no finished upload and unrelated names", () => {
    expect(findNameMatches("Something else.mp4", ads)).toEqual([]);
    expect(findNameMatches("", ads)).toEqual([]);
  });
});
