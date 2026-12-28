import { describe, expect, it } from "vitest";
import { changeText, whole } from "./look";

describe("whole", () => {
  it("shows 100 % only for a round without a mistake, and a goal's speed only for a round that reached it", () => {
    expect([99.6, 100].map(whole)).toEqual([99, 100]);
    expect([119.8, 120].map(whole)).toEqual([119, 120]);
  });
  it("takes nothing off a mean that only the computer's fractions keep under a whole number", () => {
    expect(whole((40.1 + 39.9 + 39.7 + 40.3) / 4 - 1e-14)).toBe(40);
  });
});

describe("changeText", () => {
  it("says a goal that grew with the one before it, and the first one that was measured by itself", () => {
    expect(changeText({ kind: "goal", from: 30, to: 40 })).toBe("goal 30 → 40");
    expect(changeText({ kind: "goal", to: 50 })).toBe("goal 50 wpm");
  });
});
