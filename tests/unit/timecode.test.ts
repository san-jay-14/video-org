import { describe, expect, test } from "vitest";
import { formatTimecode } from "@/lib/timecode";

describe("formatTimecode", () => {
  test.each([
    [0, "0:00"],
    [7.4, "0:07"],
    [7.99, "0:07"],
    [59.9, "0:59"],
    [65, "1:05"],
    [600, "10:00"],
    [3599, "59:59"],
    [3600, "1:00:00"],
    [3605, "1:00:05"],
    [36125, "10:02:05"],
  ])("%s -> %s", (seconds, expected) => {
    expect(formatTimecode(seconds)).toBe(expected);
  });

  test("negative, NaN and infinite values clamp to 0:00", () => {
    expect(formatTimecode(-5)).toBe("0:00");
    expect(formatTimecode(NaN)).toBe("0:00");
    expect(formatTimecode(Infinity)).toBe("0:00");
  });
});
