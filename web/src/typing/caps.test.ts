import { afterEach, describe, expect, it } from "vitest";
import type { LearnStats, Letter, ReinforceStats } from "../core/api-types";
import { app } from "../core/state.svelte";
import { boardFull, learnCaps, practiceCaps, unchanged } from "./caps";

const letter = (char: string, over: Partial<Letter>): Letter => ({
  ...({} as Letter),
  char,
  open: true,
  count: 50,
  ...over,
});
const learn = (levels: number[]) => {
  app.learn = {
    letters: levels.map((level, i) => letter("abcdefghij"[i] ?? "", { level })),
    unlocked: levels.length,
    focus: "a",
    mastery: 95,
    ringFrom: 80,
  } as LearnStats;
};
const practice = (goal: number, ms: number[]) => {
  app.reinforce = {
    goal,
    letters: ms.map((avgMs, i) => letter(String.fromCharCode(97 + i), { avgMs })),
  } as ReinforceStats;
};

afterEach(() => {
  app.learn = app.reinforce = null;
});

describe("learnCaps", () => {
  it("draws a letter just short of the mark nearly full, and only one at the mark to the brim", () => {
    learn([94, 95, 88, 80]);
    const fill = Object.values(learnCaps()).map((c) => c.fill);
    expect(fill[0]).toBeGreaterThan(0.8);
    expect(fill[0]).toBeLessThan(1);
    expect(fill[1]).toBe(1);
    expect(fill[2]).toBeLessThan(fill[0] ?? 0);
    expect(fill[3]).toBe(0);
  });
});

describe("practiceCaps", () => {
  it("never empties a key because the others got faster", () => {
    practice(60, [250, 250, 250]);
    const before = practiceCaps().a?.fill;
    practice(60, [250, 90, 90]);
    expect(practiceCaps().a?.fill).toBe(before);
  });

  it("says the time of the three slowest keys short of the goal, and of none at it", () => {
    practice(60, [150, 210, 260, 230, 300]);
    expect(Object.entries(practiceCaps()).flatMap(([k, c]) => (c.show ? [k] : []))).toEqual(["c", "d", "e"]);
  });

  it("is full when every key typed keeps the goal's pace", () => {
    practice(60, Array(24).fill(200));
    expect(boardFull()).toBe(true);
    practice(60, [...Array(23).fill(200), 201]);
    expect(boardFull()).toBe(false);
  });
});

describe("unchanged", () => {
  it("keeps the objects of the keys that show the same and replaces the others", () => {
    const before = { a: { fill: 1, pick: () => {} }, b: { fill: 0.5 }, c: { fill: 1, slips: 2 } };
    const now = unchanged(before, { a: { fill: 1, pick: () => {} }, b: { fill: 0.6 }, c: { fill: 1 } });
    expect(now.a).toBe(before.a);
    expect(now.b).toEqual({ fill: 0.6 });
    expect(now.c).toEqual({ fill: 1 });
  });
});
