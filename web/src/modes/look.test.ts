import { describe, expect, it } from "vitest";
import { whole } from "./look";

describe("whole", () => {
  it("shows 100 % only for a round without a mistake, and a mark only for a round that reached it", () => {
    expect([99.6, 100].map(whole)).toEqual([99, 100]);
    expect([119.8, 120].map(whole)).toEqual([119, 120]);
  });
  it("takes nothing off a mean that only the computer's fractions keep under a whole number", () => {
    expect(whole((40.1 + 39.9 + 39.7 + 40.3) / 4 - 1e-14)).toBe(40);
  });
});
