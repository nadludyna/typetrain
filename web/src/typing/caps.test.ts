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
  } as unknown as LearnStats;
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

it("learnCaps opens the open letters, locks the rest and hides the one to be found from memory", () => {
  learn([96, 80, 0]);
  if (app.learn?.letters[2]) app.learn.letters[2].open = false;
  expect(learnCaps("b")).toEqual({
    a: { closed: false, blank: false },
    b: { closed: false, blank: true },
    c: { closed: true, blank: false },
  });
  expect(learnCaps("").b).toEqual({ closed: false, blank: false });
});

it("practiceCaps puts a letter that no word of the level has out of play, until it is typed", () => {
  practice([50, 0, 0], "ab");
  expect(practiceCaps()).toEqual({ a: { closed: false }, b: { closed: true }, c: { closed: false } });
});

describe("unchanged", () => {
  it("keeps the objects of the keys that show the same and replaces the others", () => {
    const before = { a: { closed: true }, b: { closed: true }, c: { blank: true } };
    const now = unchanged(before, { a: { closed: true }, b: { closed: false }, c: {} });
    expect(now.a).toBe(before.a);
    expect(now.b).toEqual({ closed: false });
    expect(now.c).toEqual({});
  });
});
