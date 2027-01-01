import { afterEach, describe, expect, it } from "vitest";
import type { LearnStats, Letter } from "../core/api-types";
import { app } from "../core/state.svelte";
import { learnCaps, unchanged } from "./caps";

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

afterEach(() => {
  app.learn = null;
});

it("learnCaps opens the open letters, locks the rest and hides the one to be found from memory", () => {
  learn([96, 80, 0]);
  if (app.learn?.letters[2]) app.learn.letters[2].open = false;
  expect(learnCaps("b")).toEqual({
    a: { closed: false, secret: false },
    b: { closed: false, secret: true },
    c: { closed: true, secret: false },
  });
  expect(learnCaps("").b).toEqual({ closed: false, secret: false });
});

describe("unchanged", () => {
  it("keeps the objects of the keys that show the same and replaces the others", () => {
    const before = { a: { closed: true }, b: { closed: true }, c: { secret: true } };
    const now = unchanged(before, { a: { closed: true }, b: { closed: false }, c: {} });
    expect(now.a).toBe(before.a);
    expect(now.b).toEqual({ closed: false });
    expect(now.c).toEqual({});
  });
});
