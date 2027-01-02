import { describe, expect, it } from "vitest";
import { curve, dateOf, dates, marksOf, noon, overall, shade, spread, ticks, trend, year } from "./days";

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

describe("all the days", () => {
  it("are one, in which a longer day counts for more", () => {
    const day = { date: "", letters: [], level: 0 };
    const days = [
      { ...day, minutes: 1, wpm: 20, accuracy: 90 },
      { ...day, minutes: 3, wpm: 40, accuracy: 98 },
    ];
    expect(overall(days)).toEqual({ minutes: 4, wpm: 35, accuracy: 96 });
    expect(overall([])).toEqual({ minutes: 0, wpm: 0, accuracy: 0 });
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

  it("has the dates of some days at even steps, up to the last one", () => {
    expect(dates(0, 6)).toEqual([]);
    expect(dates(1, 6)).toEqual([0]);
    expect(dates(3, 6)).toEqual([0, 1, 2]);
    expect(dates(21, 6)).toEqual([0, 4, 8, 12, 16, 20]);
    expect(dates(23, 6)).toEqual([2, 7, 12, 17, 22]);
    expect(dates(40, 1)).toEqual([0, 39]);
  });

  it("shows where the speed goes, and begins and ends where the days do", () => {
    expect(trend([])).toEqual([]);
    expect(trend([20, 30, 10])).toEqual([20, 30, 10]); // of a few days each counts
    const days = Array.from({ length: 40 }, (_, i) => 20 + i + (i % 2 ? 4 : -4));
    const line = trend(days);
    expect([line[0], line.at(-1)]).toEqual([days[0], days.at(-1)]);
    const turns = (of: number[]) => of.filter((n, i) => i && n < (of[i - 1] ?? 0)).length;
    expect(turns(days)).toBe(19);
    expect(turns(line.slice(5, -5))).toBe(0);
  });

  it("draws one soft line through every height, never past them", () => {
    expect(curve([7], 50, 0)).toBe("M50 7");
    expect(curve([10, 40, 40, 20], 0, 30)).toBe(
      "M0 10C10 20 20 40 30 40C40 40 50 40 60 40C70 40 80 26.666666666666668 90 20",
    );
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
