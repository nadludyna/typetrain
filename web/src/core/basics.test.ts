import { describe, expect, it } from "vitest";
import { OPEN, progressOf, rounds, STEPS, spots } from "./basics";

/** seeded is a small repeatable random, so a failing round can be seen again. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    return s / 2 ** 31;
  };
}
const FINGERS = ["qaz", "wsx", "edc", "rfvtgb", "yhnujm", "ik", "ol", "p"];
const fingersOf = (text: string) => new Set([...text].flatMap((ch) => FINGERS.filter((f) => f.includes(ch))));

describe("progressOf", () => {
  const start = { step: 0, round: 0, done: [] };

  it("reads back what was kept", () => {
    const kept = { step: 1, round: 3, done: [0, 2] };
    expect(progressOf(JSON.parse(JSON.stringify(kept)))).toEqual(kept);
  });

  it("starts from the beginning for what Basics cannot have, and for the steps of an older page", () => {
    for (const bad of [
      null,
      "1",
      3,
      [],
      {},
      { step: 9, round: 2 },
      { step: -1, round: 1 },
      { step: 2, round: 40 },
      { step: 4, reps: 2, done: [0, 1] },
    ])
      expect(progressOf(bad), JSON.stringify(bad)).toEqual(start);
    expect(progressOf({ step: 2, round: 0, done: [9, "1", 4] })).toEqual({ step: 2, round: 0, done: [4] });
  });

  it("keeps the end, until Learn is opened from it", () => {
    const end = { step: STEPS.length, round: 0, done: [0, 1, 2, 3, 4, 5] };
    expect(progressOf(end)).toEqual(end);
  });
});

describe("the rounds of Basics", () => {
  const all = Array.from({ length: 100 }, (_, seed) =>
    STEPS.map((step) => ({ step, list: rounds(step, seeded(seed + 1)) })),
  ).flat();

  it("ask only for keys that are lit on the board, and for the space", () => {
    for (const { step, list } of all)
      for (const round of list)
        for (const ch of round.trim()) expect(`${OPEN[step]} `, `${step}: ${round}`).toContain(ch);
  });

  it("use every finger in every step but the one from memory", () => {
    for (const { step, list } of all)
      if (step !== "echo") expect(fingersOf(list.join("")).size, `${step}: ${list}`).toBe(8);
  });

  it("are never the same twice in a step", () => {
    for (const { step, list } of all)
      if (step !== "echo") expect(new Set(list).size, `${step}: ${list}`).toBe(list.length);
  });

  it("ask no finger twice in a sequence to remember", () => {
    for (const { step, list } of all)
      if (step === "echo") for (const round of list) expect(fingersOf(round).size, round).toBe(round.length);
  });

  it("place every key inside the picture, no two on each other", () => {
    for (const { step, list } of all) {
      if (step === "hands" || step === "train") continue;
      for (const round of list) {
        const places = spots(step, round);
        for (const { x, y } of places) expect(x >= 0 && x <= 1 && y >= 0 && y <= 1, `${step}: ${round}`).toBe(true);
        expect(new Set(places.map((p) => `${p.x} ${p.y}`)).size, `${step}: ${round}`).toBe(round.length);
      }
    }
  });
});
