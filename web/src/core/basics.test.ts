import { describe, expect, it } from "vitest";
import { LETTERS, OPEN, progressOf, rounds, STEPS, spots } from "./basics";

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
  const start = { step: "hands", round: 0, done: [] };

  it("reads back what was kept", () => {
    for (const kept of [
      { step: "wave", round: 3, done: ["hands", "ladder"] },
      { step: "end", round: 0, done: [...STEPS] },
    ])
      expect(progressOf(JSON.parse(JSON.stringify(kept)))).toEqual(kept);
  });

  it("puts whoever was at the mini-games of an older page at the end, or at the first step not done", () => {
    const at = (done: string[]) => progressOf({ step: "games", round: 0, done });
    expect(at([...STEPS])).toEqual({ step: "end", round: 0, done: [...STEPS] });
    expect(at(["hands", "words"])).toEqual({ step: "end", round: 0, done: ["hands", "words"] });
    expect(at(["hands", "ladder"])).toEqual({ step: "wave", round: 0, done: ["hands", "ladder"] });
    expect(at([])).toEqual({ step: "hands", round: 0, done: [] });
  });

  it("keeps the finished steps when the open one has fewer rounds than on an older page", () => {
    const done = ["hands", "wave", "ladder"];
    expect(progressOf({ step: "words", round: 5, done })).toEqual({ step: "words", round: 0, done });
  });

  it("starts from the beginning for what Basics cannot have, and for the numbered steps of an older page", () => {
    for (const bad of [
      null,
      "1",
      3,
      [],
      {},
      { step: 2, round: 1, done: [0, 1] },
      { step: "mirror", round: 1, done: ["hands"] },
      { step: "wave", round: -1 },
      { step: "wave", round: "1" },
    ])
      expect(progressOf(bad), JSON.stringify(bad)).toEqual(start);
    expect(progressOf({ step: "ladder", round: 0, done: [1, "echo", "words"] })).toEqual({
      step: "ladder",
      round: 0,
      done: ["words"],
    });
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

  it("ask for every letter at least twice, whatever words come", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const rand = seeded(seed);
      const text = STEPS.flatMap((step) => rounds(step, rand)).join("");
      for (const ch of LETTERS) expect(text.split(ch).length - 1, `${ch}, seed ${seed}`).toBeGreaterThanOrEqual(2);
    }
  });

  it("use every finger in every step", () => {
    for (const { step, list } of all) expect(fingersOf(list.join("")).size, `${step}: ${list}`).toBe(8);
  });

  it("are never the same twice in a step", () => {
    for (const { step, list } of all) expect(new Set(list).size, `${step}: ${list}`).toBe(list.length);
  });

  it("place every key inside the picture, no two on each other", () => {
    for (const { step, list } of all) {
      for (const round of list) {
        const places = spots(step, round);
        for (const { x, y } of places) expect(x >= 0 && x <= 1 && y >= 0 && y <= 1, `${step}: ${round}`).toBe(true);
        expect(new Set(places.map((p) => `${p.x} ${p.y}`)).size, `${step}: ${round}`).toBe(round.length);
      }
    }
  });
});
