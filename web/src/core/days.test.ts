import { describe, expect, it } from "vitest";
import { dateOf, marksOf, noon, shade, spread, ticks, year } from "./days";

describe("the calendar", () => {
  it("ends today and has 53 weeks that begin on Monday, in any time of the year", () => {
    for (const today of ["2027-01-01", "2026-03-29", "2024-02-29", "2026-10-25", "2026-08-03", "2026-08-09"]) {
      const cells = year(noon(today));
      expect(cells.at(-1)?.date).toBe(today);
      expect(cells.at(-1)?.week).toBe(52);
      expect(new Set(cells.map((c) => c.date)).size).toBe(cells.length);
      for (const { date, weekday, month } of cells) {
        expect((noon(date).getDay() + 6) % 7, date).toBe(weekday);
        expect(month, date).toBe(date.endsWith("-01"));
      }
    }
  });

  it("names a day by the typist's own clock", () => {
    expect(dateOf(new Date(2027, 0, 5, 0, 1))).toBe("2027-01-05");
    expect(dateOf(new Date(2027, 0, 5, 23, 59))).toBe("2027-01-05");
  });

  it("is brighter the more was typed", () => {
    expect([0, 0.4, 5, 5.1, 12, 90].map(shade)).toEqual([0, 1, 1, 2, 3, 4]);
  });
});

describe("the chart", () => {
  it("stands on round speeds that hold every day", () => {
    for (const speeds of [[40], [0], [38, 54], [20, 61.5], [12, 140], [39.9, 40.1]]) {
      const { low, high, at } = ticks(speeds);
      expect(low).toBeLessThanOrEqual(Math.min(...speeds));
      expect(high).toBeGreaterThanOrEqual(Math.max(...speeds));
      expect(at[0]).toBe(low);
      expect(at.at(-1)).toBe(high);
      expect(at.length, `${speeds}`).toBeLessThanOrEqual(4);
    }
  });

  it("names the letters and the levels in the order of the days", () => {
    const day = { date: "", minutes: 1, wpm: 1, accuracy: 1 };
    expect(
      marksOf([
        { ...day, letters: ["s", "a"], level: 0 },
        { ...day, letters: [], level: 2 },
      ]),
    ).toEqual([
      { day: 0, letter: "s", level: 0 },
      { day: 0, letter: "a", level: 0 },
      { day: 1, letter: "", level: 2 },
    ]);
  });

  it("keeps things in a row apart, in order and inside", () => {
    expect(spread([50], 20, 100)).toEqual([50]);
    expect(spread([0, 0, 100, 100], 20, 100)).toEqual([0, 20, 80, 100]);
    expect(spread([50, 50, 50], 20, 100)).toEqual([50, 70, 90]);
    expect(spread([], 20, 100)).toEqual([]);
    const many = spread(Array(9).fill(100), 20, 100);
    expect(many).toEqual([null, null, null, 0, 20, 40, 60, 80, 100]);
  });
});
