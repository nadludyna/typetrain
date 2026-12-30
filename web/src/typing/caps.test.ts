import { afterEach, describe, expect, it } from "vitest";
import type { LearnStats, Letter, PracticeStats, Round } from "../core/api-types";
import { app } from "../core/state.svelte";
import type { RoundResult } from "../modes/result";
import { learnCaps, practiceCaps, quiet, unchanged } from "./caps";

const letter = (char: string, over: Partial<Letter>): Letter => ({
  ...({} as Letter),
  char,
  open: true,
  count: 50,
  avgMs: 200,
  ...over,
});
const learn = (levels: number[]) => {
  app.learn = {
    letters: levels.map((level, i) => letter("abcdefghij"[i] ?? "", { level })),
    unlocked: levels.length,
    focus: "a",
    gain: 5,
    loss: 10,
  } as LearnStats;
};
const practice = (goal: number, ms: number[], calibrate = 0) => {
  app.practice = {
    goal,
    calibrate,
    absent: [""],
    wordLevels: [200],
    standing: { level: 1 },
    history: { rounds: [] as Round[] },
    letters: ms.map((avgMs, i) => letter(String.fromCharCode(97 + i), { avgMs, count: avgMs ? 50 : 0 })),
  } as PracticeStats;
};

afterEach(() => {
  app.learn = app.practice = null;
});

describe("learnCaps", () => {
  it("opens the open letters, locks the rest, and says nothing of how well they go", () => {
    learn([96, 80, 0]);
    if (app.learn?.letters[2]) app.learn.letters[2].open = false;
    const { a, b, c } = learnCaps();
    expect([a?.closed, b?.closed, c?.closed]).toEqual([undefined, undefined, true]);
    expect([a?.name, b?.name, c?.name]).toEqual(["A", "B", "C"]);
  });

  it("names the keys pressed instead of a letter", () => {
    learn([95, 90]);
    if (app.learn) app.learn.confusions = [{ want: "a", typed: "b", n: 4 }];
    expect(learnCaps().a?.tip).toBe("Instead of A: B 4×.");
    expect(learnCaps().a?.name).toBe("A. Instead of A: B 4×.");
    expect(learnCaps().b?.tip).toBeUndefined();
    expect(quiet(learnCaps()).a?.tip).toBeUndefined();
  });
});

describe("practiceCaps", () => {
  it("says the time of a key in its tip", () => {
    practice(60, [260, 0]);
    expect(practiceCaps().a).toMatchObject({ tip: "260 ms.", name: "A. 260 ms." });
    expect(practiceCaps().b).toMatchObject({ tip: undefined, name: "B" });
  });

  it("fills a key as far as its letter is on the way to the goal, whole only at the goal", () => {
    practice(60, [260, 210, 0]);
    const [a, b, c] = app.practice?.letters ?? [];
    if (a && b && c) {
      Object.assign(a, { level: 99, done: false });
      Object.assign(b, { level: 97, done: true });
      c.count = 0;
    }
    const charges = () => ["a", "b", "c"].map((ch) => practiceCaps()[ch]?.charge);
    expect(charges()).toEqual([0.9, 1, undefined]);
    if (app.practice) app.practice.calibrate = 3; // the goal is not set yet
    expect(charges()).toEqual([undefined, undefined, undefined]);
  });

  it("puts a letter that no word of the level has out of play, until it is typed", () => {
    practice(60, [260, 0, 0]);
    if (app.practice) app.practice.absent = ["ab"];
    const { a, b, c } = practiceCaps();
    expect([a?.closed, b?.closed, c?.closed]).toEqual([false, true, false]);
  });

  it("says after a round what its slow pairs took on their keys, and of a pair with mistakes how many", () => {
    practice(60, [200, 210, 220]);
    const tips = (pairs: RoundResult["pairs"]) => {
      const caps = practiceCaps({ round: { wpm: 0, accuracy: 0 }, changes: [], pairs });
      return [caps.a?.tip, caps.b?.tip, caps.c?.tip];
    };
    const [a, b, c] = tips([{ pair: "ab", was: 420, now: 90.4 }]);
    expect(a).toBe("200 ms. ab: 90 ms.");
    expect(b).toBe("210 ms. ab: 90 ms.");
    expect(c).toBe("220 ms.");
    expect(tips([{ pair: "ab", misses: true, was: 6, now: 1 }])[1]).toBe("210 ms. ab: 1 mistake.");
    expect(tips([{ pair: "ab", misses: true, was: 6, now: 5 }])[1]).toBe("210 ms. ab: 5 mistakes.");
  });
});

describe("unchanged", () => {
  it("keeps the objects of the keys that show the same and replaces the others", () => {
    const before = { a: { fill: 1, pick: () => {} }, b: { fill: 0.5 }, c: { fill: 1, tip: "2" } };
    const now = unchanged(before, { a: { fill: 1, pick: () => {} }, b: { fill: 0.6 }, c: { fill: 1 } });
    expect(now.a).toBe(before.a);
    expect(now.b).toEqual({ fill: 0.6 });
    expect(now.c).toEqual({ fill: 1 });
  });
});
