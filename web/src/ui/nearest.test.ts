import { describe, expect, it } from "vitest";
import { nearestIndex } from "./nearest";

describe("nearestIndex", () => {
  it("picks the point closest along x, the first of two as close", () => {
    expect(nearestIndex([0, 100, 200], 140)).toBe(1);
    expect(nearestIndex([0, 100, 200], 160)).toBe(2);
    expect(nearestIndex([0, 100, 200], -50)).toBe(0);
    expect(nearestIndex([0, 100], 50)).toBe(0);
  });
  it("picks none on a chart with no points", () => {
    expect(nearestIndex([], 10)).toBeNull();
  });
});
