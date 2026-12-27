import { describe, expect, it } from "vitest";
import { spaced, trendChart, typedShare, wordLine } from "./trend";

describe("trendChart", () => {
  it("scales to whole steps around the rounds and the line to reach", () => {
    const t = trendChart([31, 38, 44], 800, 150, { step: 10, mark: 50 });
    expect(t.ticks).toEqual([60, 50, 40, 30, 20].map((value, n) => ({ value, y: n * 37.5 })));
    expect(t.mark).toBeCloseTo(37.5);
  });
  it("has as many numbers on the scale as there is room for, round ones", () => {
    const scale = (height: number, values = [24, 61]) =>
      trendChart(values, 800, height, { step: 10 }).ticks.map((k) => k.value);
    expect(scale(150)).toEqual([70, 60, 50, 40, 30, 20, 10]);
    expect(scale(120)).toEqual([80, 60, 40, 20, 0]);
    expect(scale(60)).toEqual([100, 50, 0]);
  });
  it("has a tick for every round, or for every second, fifth and so on, the last one always", () => {
    const stops = (rounds: number) => trendChart(Array(rounds).fill(40), 620, 150, { step: 10 }).stops;
    expect(stops(3)).toEqual([10, 310, 610]);
    expect(stops(101)).toHaveLength(101); // 6 px apart
    expect(stops(201)).toHaveLength(101);
    expect(stops(500).length).toBeLessThanOrEqual(101);
    expect(stops(500).at(-1)).toBe(610);
  });
  it("never scales a percentage over its top or a number under zero", () => {
    expect(trendChart([96, 99, 100], 800, 150, { step: 5, most: 100, mark: 90 }).ticks.map((k) => k.value)).toEqual([
      100, 95, 90, 85,
    ]);
    expect(trendChart([0, 0], 800, 150, { step: 5, most: 100 }).ticks.map((k) => k.value)).toEqual([5, 0]);
    expect(trendChart([5, 250], 800, 90, { step: 10 }).ticks.map((k) => k.value)).toEqual([300, 200, 100, 0]);
  });
  it("marks the highest round, the latest of equals", () => {
    expect(trendChart([50, 62, 62, 40], 800, 150, { step: 10 }).best).toBe(2);
  });
  it("draws the rounds, and over them the mean of the ten up to each", () => {
    const t = trendChart([40, 60], 800, 100, { step: 10 });
    expect(t.rounds).toBe("M10.0 75.0 L790.0 25.0");
    expect(t.line).toBe("M10.0 75.0 L790.0 50.0");
    const long = trendChart([...Array(10).fill(40), ...Array(10).fill(60)], 800, 100, { step: 10 });
    expect(long.line.endsWith(" 25.0")).toBe(true); // the last ten only: none of the slow ones is in it
  });
  it("says the average of the last ten rounds, and its change against the ten before once there are ten", () => {
    const average = (values: number[]) => trendChart(values, 800, 100, { step: 10 }).average;
    expect(average([])).toBeNull();
    expect(average([40, 50])).toEqual({ now: 45, change: null });
    expect(average([90, ...Array(18).fill(40)])).toEqual({ now: 40, change: null }); // nine: a fast one would weigh too much
    expect(average([...Array(10).fill(60), ...Array(10).fill(41)])).toEqual({ now: 41, change: -19 });
  });
  it("keeps every number finite with one round, and with none it is the scale and the line to reach", () => {
    expect(trendChart([40], 800, 150, { step: 10 }).points).toEqual([{ x: 10, y: 75, value: 40 }]);
    const none = trendChart([], 800, 150, { step: 5, most: 100, mark: 95 });
    expect(none).toMatchObject({ points: [], line: "", best: -1, average: null });
    expect(none.ticks.map((k) => k.value)).toEqual([100, 95, 90]);
  });
});

describe("wordLine", () => {
  const word = (wpm: number) => ({ word: "a", wpm, accuracy: 100 });
  it("draws the timed words over the whole field, the slowest at its foot", () => {
    const l = wordLine([word(60), word(0), word(40), word(50)], 252, 28);
    expect(l?.points.map((p) => [p.x, p.y])).toEqual([
      [1.5, 0],
      [126, 28],
      [250.5, 14],
    ]);
    expect(l?.points[1]?.word.wpm).toBe(40); // the untimed one has no place on it
  });
  it("keeps its middle when every word was as fast, and is none under two words", () => {
    expect(wordLine([word(60), word(60)], 252, 28)?.points.map((p) => p.y)).toEqual([14, 14]);
    expect(wordLine([word(60), word(0)], 252, 28)).toBeNull();
    expect(wordLine([], 252, 28)).toBeNull();
  });
  it("goes as far as a round did that its mistake limit ended, and then the rest of the way", () => {
    const l = wordLine([word(60), word(40)], 203, 28, 0.25);
    expect(l?.line).toBe("M1.5 0.0 L51.5 28.0");
    expect(l?.left).toBe("M51.5 28.0 L201.5 28.0");
    expect(wordLine([word(60)], 203, 28, 0.1)?.line).toBe("M21.5 14.0"); // its one word has a place
    expect(wordLine([word(60), word(40)], 203, 28)?.left).toBe("");
  });
});

describe("typedShare", () => {
  const words = Array(6).fill({ word: "four", wpm: 60, accuracy: 100 });
  it("is a whole round, or how far one got that its mistake limit ended: in words, or in seconds", () => {
    expect(typedShare({ length: "words-30", words })).toBe(1);
    expect(typedShare({ length: "words-30", words, struck: true })).toBeCloseTo(0.2);
    expect(typedShare({ length: "time-15", words, struck: true })).toBeCloseTo(0.4); // a word a second
    expect(typedShare({ length: "time-15", words: [], struck: true })).toBe(0);
  });
});

describe("spaced", () => {
  it("leaves out labels that would meet, but never the one that comes first", () => {
    const labels = [{ x: 0 }, { x: 10 }, { x: 20 }, { x: 30 }];
    expect(spaced(labels, 16, () => false).map((l) => l.x)).toEqual([0, 20]);
    expect(spaced(labels, 16, (l) => l.x === 10).map((l) => l.x)).toEqual([10, 30]);
  });
});
