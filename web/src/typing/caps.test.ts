import { afterEach, describe, expect, it } from "vitest";
import type { LearnStats, Letter, PracticeStats } from "../core/api-types";
import { app } from "../core/state.svelte";
import { learnCaps, practiceCaps, unchanged } from "./caps";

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
    gain: 5,
    loss: 10,
  } as LearnStats;
};
const practice = (counts: number[], absent: string) => {
  app.practice = {
    absent: [absent],
    wordLevels: [200],
    standing: { level: 1 },
    letters: counts.map((count, i) => letter(String.fromCharCode(97 + i), { count })),
  } as PracticeStats;
};

afterEach(() => {
  app.learn = app.practice = null;
});

it("learnCaps opens the open letters and locks the rest", () => {
  learn([96, 80, 0]);
  if (app.learn?.letters[2]) app.learn.letters[2].open = false;
  expect(learnCaps()).toEqual({ a: { closed: false }, b: { closed: false }, c: { closed: true } });
});

it("practiceCaps puts a letter that no word of the level has out of play, until it is typed", () => {
  practice([50, 0, 0], "ab");
  expect(practiceCaps()).toEqual({ a: { closed: false }, b: { closed: true }, c: { closed: false } });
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
