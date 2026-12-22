import { describe, expect, it } from "vitest";
import { changeText, MEASURE } from "./look";

describe("MEASURE", () => {
  it("shows 100 % only for a round without a mistake", () => {
    expect([99.6, 100].map(MEASURE.accuracy.whole)).toEqual([99, 100]);
    expect(MEASURE.speed.whole(99.6)).toBe(100);
  });
});

describe("changeText", () => {
  it("says a goal that grew with the one before it, and the first one that was measured by itself", () => {
    expect(changeText({ kind: "goal", from: 30, to: 40 })).toBe("goal 30 → 40");
    expect(changeText({ kind: "goal", to: 50 })).toBe("your goal: 50 wpm");
  });
});
