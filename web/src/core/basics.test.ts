import { describe, expect, it } from "vitest";
import { lapped, paceOf, progressOf, READY, ready, rounds, STEPS, spots, timed } from "./basics";
import { LETTERS } from "./letters";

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
  const none = { laps: [], lap: { ms: 0, keys: 0 } };
  const start = { step: "hands", round: 0, done: [], found: {}, ...none };

  it("reads back what was kept", () => {
    for (const kept of [
      { step: "ladder", round: 3, done: ["hands"], found: {}, laps: [], lap: { ms: 900, keys: 2 } },
      { step: "keys", round: 0, done: ["hands", "ladder"], found: { f: 2 }, ...none },
      { step: "end", round: 0, done: [...STEPS], found: { f: 3 }, laps: [41, 62], lap: { ms: 0, keys: 0 } },
      { step: "ladder", round: 2, done: ["hands"], found: {}, laps: [41], lap: { ms: 0, keys: 0 } },
    ])
      expect(progressOf(JSON.parse(JSON.stringify(kept)))).toEqual(kept);
  });

  it("puts whoever was at a step of an older page, or at its end, at the first step not done", () => {
    for (const step of ["games", "wave", "words", "end"]) {
      const at = (done: string[]) => progressOf({ step, round: 2, done });
      expect(at(["hands", "ladder", "keys"])).toEqual(start);
      expect(at(["hands", "wave", "ladder"])).toEqual({
        step: "keys",
        round: 0,
        done: ["hands", "ladder"],
        found: {},
        ...none,
      });
      expect(at(["hands", "words"])).toEqual({ step: "ladder", round: 0, done: ["hands"], found: {}, ...none });
      expect(at([])).toEqual(start);
    }
  });

  it("begins the open step again when it has fewer rounds than on an older page", () => {
    expect(progressOf({ step: "hands", round: 5, done: ["ladder"] })).toEqual({
      step: "hands",
      round: 0,
      done: ["ladder"],
      found: {},
      ...none,
    });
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
      { step: "hands", round: -1 },
      { step: "hands", round: "1" },
    ])
      expect(progressOf(bad), JSON.stringify(bad)).toEqual(start);
    expect(progressOf({ step: "ladder", round: 0, done: [1, "echo", "hands"] })).toEqual({
      step: "ladder",
      round: 0,
      done: ["hands"],
      found: {},
      ...none,
    });
  });
});

describe("the laps of Basics", () => {
  it("have a pace: a long pause counts as a short one, and READY once reached stays", () => {
    const lap = [500, 1500, 60_000].reduce(timed, { ms: 0, keys: 0 });
    expect(lap).toEqual({ ms: 7000, keys: 3 });
    expect(paceOf(lap)).toBe(26);
    expect(paceOf({ ms: 0, keys: 0 })).toBe(0);
    expect(lapped([40], { ms: 30_000, keys: 30 })).toEqual([40, 60]);
    expect(ready([])).toBe(false);
    expect(ready([40, READY - 1])).toBe(false);
    expect(ready([40, READY, 50])).toBe(true);
  });

  it("are shorter after the first one", () => {
    for (let seed = 1; seed <= 50; seed++) {
      expect(rounds("hands", 1, seeded(seed))).toHaveLength(1);
      expect(new Set(rounds("ladder", 1, seeded(seed))).size).toBe(3);
    }
  });
});

describe("the rounds of Basics", () => {
  const MADE = STEPS.filter((step) => step !== "keys"); // drill.test.ts has the others
  const all = Array.from({ length: 100 }, (_, seed) =>
    MADE.map((step) => ({ step, list: rounds(step, 0, seeded(seed + 1)) })),
  ).flat();

  it("ask for every letter at least twice, whatever words come", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const rand = seeded(seed);
      const text = STEPS.flatMap((step) => rounds(step, 0, rand)).join("");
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
