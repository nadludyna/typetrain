import { describe, expect, it } from "vitest";
import { spaced, trendChart } from "./trend";

describe("trendChart", () => {
  it("scales to whole steps around the rounds and the line to reach", () => {
    const t = trendChart([31, 38, 44], 800, 150, { step: 10, mark: 50 });
    expect(t.ticks.map((k) => k.value)).toEqual([60, 20]);
    expect(t.mark).toBeCloseTo(37.5);
  });
  it("never scales a percentage over its top or a number under zero", () => {
    expect(trendChart([96, 99, 100], 800, 150, { step: 5, most: 100, mark: 90 }).ticks.map((k) => k.value)).toEqual([
      100, 85,
    ]);
    expect(trendChart([0, 0], 800, 150, { step: 5, most: 100 }).ticks.map((k) => k.value)).toEqual([5, 0]);
    expect(trendChart([5, 250], 800, 150, { step: 10 }).ticks.map((k) => k.value)).toEqual([260, 0]);
  });
  it("marks the highest round, the latest of equals", () => {
    expect(trendChart([50, 62, 62, 40], 800, 150, { step: 10 }).best).toBe(2);
  });
  it("draws few rounds as they are and many as a mean with the rounds behind it", () => {
    const few = trendChart([40, 60], 800, 100, { step: 10 });
    expect(few.line).toBe("M8.0 75.0 L792.0 25.0");
    expect(few.rounds).toBe("");
    const many = trendChart(
      Array.from({ length: 40 }, (_, i) => (i % 2 ? 60 : 40)),
      800,
      100,
      { step: 10 },
    );
    expect(many.rounds).toContain("75.0");
    expect(many.line).not.toContain("75.0");
  });
  it("keeps every number finite with one round, and with none it is the scale and the line to reach", () => {
    expect(trendChart([40], 800, 150, { step: 10 }).points).toEqual([{ x: 8, y: 75, value: 40 }]);
    const none = trendChart([], 800, 150, { step: 5, most: 100, mark: 95 });
    expect(none).toMatchObject({ points: [], line: "", best: -1 });
    expect(none.ticks.map((k) => k.value)).toEqual([100, 90]);
  });
});

describe("spaced", () => {
  it("leaves out labels that would meet, but never the one that comes first", () => {
    const labels = [{ x: 0 }, { x: 10 }, { x: 20 }, { x: 30 }];
    expect(spaced(labels, 16, () => false).map((l) => l.x)).toEqual([0, 20]);
    expect(spaced(labels, 16, (l) => l.x === 10).map((l) => l.x)).toEqual([10, 30]);
  });
});
