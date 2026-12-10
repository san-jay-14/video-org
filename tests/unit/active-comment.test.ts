import { describe, expect, test } from "vitest";
import { findActiveIndex } from "@/lib/active-comment";

describe("findActiveIndex", () => {
  const times = [2, 5, 5, 9];

  test("returns -1 before the first comment and for an empty list", () => {
    expect(findActiveIndex(times, 0)).toBe(-1);
    expect(findActiveIndex(times, 1.99)).toBe(-1);
    expect(findActiveIndex([], 10)).toBe(-1);
  });

  test("returns the latest comment at or before the time", () => {
    expect(findActiveIndex(times, 2)).toBe(0);
    expect(findActiveIndex(times, 4.9)).toBe(0);
    expect(findActiveIndex(times, 7)).toBe(2);
    expect(findActiveIndex(times, 9)).toBe(3);
    expect(findActiveIndex(times, 1000)).toBe(3);
  });

  test("picks the last of several comments at the same time", () => {
    expect(findActiveIndex(times, 5)).toBe(2);
  });

  test("agrees with a linear scan on many inputs", () => {
    const many = Array.from({ length: 300 }, (_, i) => i * 0.37);
    for (let t = -1; t < 120; t += 0.13) {
      let expected = -1;
      many.forEach((time, i) => time <= t && (expected = i));
      expect(findActiveIndex(many, t)).toBe(expected);
    }
  });
});
