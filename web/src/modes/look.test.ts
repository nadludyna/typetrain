import { describe, expect, it } from "vitest";
import { changeText, MEASURE } from "./look";

describe("MEASURE", () => {
  it("shows 100 % only for a round without a mistake, and a goal's speed only for a round that reached it", () => {
    expect([99.6, 100].map(MEASURE.accuracy.whole)).toEqual([99, 100]);
    expect([119.8, 120].map(MEASURE.speed.whole)).toEqual([119, 120]);
  });
  it("takes nothing off a mean that only the computer's fractions keep under a whole number", () => {
    expect(MEASURE.speed.whole((40.1 + 39.9 + 39.7 + 40.3) / 4 - 1e-14)).toBe(40);
  });
});

describe("changeText", () => {
  it("says a goal that grew with the one before it, and the first one that was measured by itself", () => {
    expect(changeText({ kind: "goal", from: 30, to: 40 })).toBe("goal 30 → 40");
    expect(changeText({ kind: "goal", to: 50 })).toBe("your goal: 50 wpm");
  });

  it("names the mistake that ended a round: its word is off the page by then", () => {
    const struck = { kind: "struck", typed: "e", word: "never" } as const;
    expect(changeText({ ...struck, want: "n" })).toBe("Mistake limit: e for n in never");
    expect(changeText({ ...struck, want: " " })).toBe("Mistake limit: extra e after never");
  });

  it("says why a round does not count toward the next word level", () => {
    expect(changeText({ kind: "inaccurate", need: 96, words: 500 })).toBe("the top 500 words need 96% accuracy");
    expect(changeText({ kind: "over", left: 3, words: 500 })).toBe("counting anew: 3 rounds to the top 500 words");
  });
});
