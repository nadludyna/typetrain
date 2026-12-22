import { expect, test } from "vitest";
import { roundChart } from "./chart";

const word = (w: string, wpm: number | null, acc = 100) => ({ word: w, wpm, acc, ms: 500 });

test("a round's line runs the field's width but for its sides, in the order typed, the faster word higher", () => {
  const c = roundChart([word("a", 40), word("b", 60), word("c", 50)], 200, 100);
  expect(c?.points.map((p) => p.x)).toEqual([8, 100, 192]);
  const [a, b, d] = c?.points ?? [];
  expect(b?.y).toBeLessThan(d?.y ?? 0);
  expect(d?.y).toBeLessThan(a?.y ?? 0);
  expect(c?.line.startsWith("M8.0 ")).toBe(true);
});

test("the scale is in tens around the round, and takes in the goal", () => {
  const c = roundChart([word("a", 52), word("b", 68)], 200, 100, 90);
  expect(c?.ticks.map((t) => t.value)).toEqual([100, 40]);
  expect(c?.ticks.map((t) => t.y)).toEqual([0, 100]);
  expect(c?.goal).toBeCloseTo(100 - ((90 - 40) / 60) * 100);
  expect(roundChart([word("a", 52), word("b", 68)], 200, 100)?.goal).toBeNull();
});

test("a goal far under the round stays off its scale, so the round's ups and downs keep the height", () => {
  const words = [word("a", 200), word("b", 137), word("c", 214)];
  const c = roundChart(words, 200, 100, 30);
  expect(c?.goal).toBeNull();
  expect(c).not.toHaveProperty("under"); // off the scale is off the page: no mark at the floor stands for it
  expect(c?.ticks.map((t) => t.value)).toEqual(roundChart(words, 200, 100)?.ticks.map((t) => t.value));
  expect(roundChart(words, 200, 100, 100)?.goal).not.toBeNull();
});

test("a word that was not timed is left out; one timed word is a point, and none make no chart", () => {
  expect(roundChart([word("a", 40), word("b", null), word("c", 50)], 200, 100)?.points).toHaveLength(2);
  expect(roundChart([word("a", 40), word("b", null)], 200, 100)?.points.map((p) => p.x)).toEqual([8]);
  expect(roundChart([word("b", null)], 200, 100)).toBeNull();
});

test("the scale has a height at any speed, also when every word is as fast", () => {
  for (const wpm of [0, 5, 250]) {
    const c = roundChart([word("a", wpm), word("b", wpm)], 200, 100);
    expect(c?.points.every((p) => p.y >= 0 && p.y <= 100)).toBe(true);
  }
});

const names = (c: ReturnType<typeof roundChart>) =>
  c?.points.flatMap((p) => (p.name === null ? [] : [{ word: p.word.word, left: p.name }]));

test("the three slowest words are marked; of two whose names would meet only the slower is named", () => {
  const speeds = [80, 30, 35, 80, 80, 80, 80, 80, 80, 40, 80];
  const c = roundChart(
    speeds.map((s, i) => word(`w${i}`, s)),
    500,
    100,
  );
  expect(c?.points.filter((p) => p.slow).map((p) => p.word.word)).toEqual(["w1", "w2", "w9"]);
  expect(names(c)?.map((n) => n.word)).toEqual(["w1", "w9"]);
});

test("a name takes the room of its letters, and at a side it stays inside the chart", () => {
  const speeds = Array.from({ length: 21 }, (_, i) => ({ 20: 20, 17: 30, 5: 40 })[i] ?? 80);
  const c = (long: string) =>
    roundChart(
      speeds.map((s, i) => word(i === 20 ? long : `w${i}`, s)),
      520,
      100,
    );
  expect(names(c("me"))?.map((n) => n.word)).toEqual(["w5", "w17", "me"]);
  const wide = names(c("internationalization"));
  expect(wide?.map((n) => n.word)).toEqual(["w5", "internationalization"]);
  expect(wide?.at(-1)?.left).toBeCloseTo(520 - 23 * 8.4);
});
