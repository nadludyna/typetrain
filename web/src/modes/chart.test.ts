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
  expect(c?.ticks.map((t) => t.value)).toEqual([100, 70, 40]);
  expect(c?.ticks.map((t) => t.y)).toEqual([0, 50, 100]);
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

test("a word that was not timed is left out, and one timed word makes no line", () => {
  expect(roundChart([word("a", 40), word("b", null), word("c", 50)], 200, 100)?.points).toHaveLength(2);
  expect(roundChart([word("a", 40), word("b", null)], 200, 100)).toBeNull();
});

test("the three slowest words are marked; of two side by side only the slower is named", () => {
  const speeds = [80, 30, 35, 80, 80, 80, 80, 80, 80, 40, 80];
  const c = roundChart(
    speeds.map((s, i) => word(`w${i}`, s)),
    1000,
    100,
  );
  expect(c?.points.filter((p) => p.slow).map((p) => p.word.word)).toEqual(["w1", "w2", "w9"]);
  expect(c?.points.filter((p) => p.named).map((p) => p.word.word)).toEqual(["w1", "w9"]);
});

test("a name at a side stands inward and takes the room of two: a slow word close to it keeps no name", () => {
  // w20 is at the right side, its name left of it; w17, 148 px away, would be named into it
  const speeds = Array.from({ length: 21 }, (_, i) => ({ 20: 20, 17: 30, 5: 40 })[i] ?? 80);
  const c = roundChart(
    speeds.map((s, i) => word(`w${i}`, s)),
    1000,
    100,
  );
  expect(c?.points.at(-1)?.anchor).toBe("end");
  expect(c?.points.filter((p) => p.named).map((p) => p.word.word)).toEqual(["w5", "w20"]);
});
