import { describe, expect, test } from "vitest";
import { peersFrom, typingLabel, type PresenceMeta } from "@/lib/presence";

const meta = (userId: string, name: string, typing = false): PresenceMeta => ({ userId, name, typing });

describe("peersFrom", () => {
  test("folds tabs into people, leaves out the viewer and sorts by name", () => {
    const peers = peersFrom(
      { t1: [meta("b", "Ben Cho")], t2: [meta("a", "Ana Ruiz")], t3: [meta("me", "Sanjay")], t4: [meta("a", "Ana Ruiz")] },
      "me",
    );
    expect(peers.map((p) => p.name)).toEqual(["Ana Ruiz", "Ben Cho"]);
  });

  test("a person is typing when any of their tabs is", () => {
    const peers = peersFrom({ t1: [meta("a", "Ana", false)], t2: [meta("a", "Ana", true)] }, "me");
    expect(peers).toEqual([{ userId: "a", name: "Ana", typing: true }]);
  });

  test("ignores entries without a user", () => {
    expect(peersFrom({ t1: [{ userId: "", name: "", typing: false }] }, "me")).toEqual([]);
  });
});

describe("typingLabel", () => {
  const typing = (...names: string[]) => names.map((name) => ({ userId: name, name: `${name} Smith`, typing: true }));
  test("is empty when nobody types", () => {
    expect(typingLabel([{ userId: "a", name: "Ana", typing: false }])).toBe("");
  });
  test("uses first names and counts the rest", () => {
    expect(typingLabel(typing("Ana"))).toBe("Ana is typing");
    expect(typingLabel(typing("Ana", "Ben"))).toBe("Ana and Ben are typing");
    expect(typingLabel(typing("Ana", "Ben", "Cy"))).toBe("Ana, Ben and 1 other are typing");
    expect(typingLabel(typing("Ana", "Ben", "Cy", "Di"))).toBe("Ana, Ben and 2 others are typing");
  });
});
