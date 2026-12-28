import { describe, expect, it } from "vitest";
import { daysOf, heights } from "./days";

/** round is one finished on that day of March, at that hour of the typist's own clock. */
const round = (day: number, hour: number, wpm: number, accuracy = 96) => ({
  wpm,
  accuracy,
  finishedAt: new Date(2026, 2, day, hour).toISOString(),
});
const day = (wpm: number) => ({ at: new Date(), wpm, accuracy: 96 });

describe("daysOf", () => {
  it("takes the mean of each day's rounds, the oldest day first", () => {
    const days = daysOf([round(4, 23, 50, 98), round(4, 0, 40, 94), round(2, 12, 30)]);
    expect(days.map((d) => [d.at.getDate(), d.wpm, d.accuracy])).toEqual([
      [2, 30, 96],
      [4, 45, 96],
    ]);
  });

  it("keeps the newest 60 days", () => {
    const days = daysOf(Array.from({ length: 80 }, (_, n) => round(80 - n, 12, 80 - n)));
    expect(days).toHaveLength(60);
    expect([days[0]?.wpm, days.at(-1)?.wpm]).toEqual([21, 80]);
  });

  it("is empty before the first round", () => expect(daysOf([])).toEqual([]));
});

describe("heights", () => {
  it("puts the slowest day at the foot and the fastest at the top", () => {
    expect(heights([day(30), day(45), day(60)])).toEqual([0, 0.5, 1]);
  });

  it("draws an even pace as an even line in the middle", () => {
    const [a = 0, b = 0] = heights([day(50), day(51)]);
    expect(a).toBeGreaterThan(0.4);
    expect(b).toBeLessThan(0.6);
    expect(heights([day(50), day(50)])).toEqual([0.5, 0.5]);
  });
});
