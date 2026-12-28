import { describe, expect, it } from "vitest";
import type { LearnStats, Letter } from "../core/api-types";
import { app } from "../core/state.svelte";
import { learnFocus, learnTarget, liveLevel, ripe, streakBar } from "./learn";

const letter = (char: string, open: boolean): Letter => ({ char, count: 0, level: 0, avgMs: 0, open });
const learn = (unlocked: number, focus = "") => ({
  letters: ["s", "a", "l", "d", "f"].map((c, i) => ({ ...letter(c, i < unlocked), level: 95 })),
  unlocked,
  focus,
  slip: 90,
});

describe("learnFocus", () => {
  it("is the letter the server picked for the round when it is open", () => {
    expect(learnFocus(learn(4), "a")).toBe("a");
  });

  it("is the letter the stats name before a round has started", () => {
    expect(learnFocus(learn(4, "a"), "")).toBe("a");
    expect(learnFocus(learn(4, "a"), "l")).toBe("l");
  });

  it("is nothing without Learn's stats", () => {
    expect(learnFocus(null, "a")).toBe("");
  });
});

describe("learnTarget", () => {
  it("is the letter the round leans on: the newest, or an older one that slipped", () => {
    expect(learnTarget(learn(4), "d")?.char).toBe("d");
    expect(learnTarget(learn(4), "a")?.char).toBe("a");
  });

  it("is the one the stats name before a round has started", () => {
    expect(learnTarget(learn(4, "a"), "")?.char).toBe("a");
  });

  it("is nothing without Learn's stats", () => {
    expect(learnTarget(null, "a")).toBeNull();
  });
});

describe("liveLevel", () => {
  const rules = { accWindow: 100, accPrior: 1 };
  const typed = (count: number, level: number): Letter => ({
    char: "s",
    count,
    level,
    avgMs: 0,
    open: true,
  });

  it("is the saved level, rounded down, before the letter is pressed in the round", () => {
    app.liveLetters = {};
    expect(liveLevel(typed(40, 94.9), rules)).toBe(94);
  });

  it("starts a letter never typed from its first presses, as the server will count them, not from a 0", () => {
    app.liveLetters = { s: [15, 15] };
    expect(liveLevel(typed(0, 0), rules)).toBe(93); // 15 right of 15, one miss added: 15/16
  });

  it("counts the round's presses on after the saved ones", () => {
    app.liveLetters = { s: [10, 10] };
    expect(liveLevel(typed(50, 90), rules)).toBe(91); // 0.9 of 51, then 10 of 10: 55.9 of 61
  });

  it("lets the round's presses push the oldest saved ones out of the window", () => {
    app.liveLetters = { s: [100, 100] };
    expect(liveLevel(typed(100, 50), rules)).toBe(99); // the window is the round's alone: 100 of 101
  });
});

describe("ripe", () => {
  /** state is four open letters of five at 95 %, the ones in `levels` at another level. */
  const state = (levels: Record<string, number> = {}, unlocked = 4) =>
    ({
      ...learn(unlocked),
      letters: learn(unlocked).letters.map((l) => ({ ...l, count: 100, level: levels[l.char] ?? l.level })),
      mastery: 95,
      accWindow: 100,
      accPrior: 1,
    }) as unknown as LearnStats;

  it("is a newest letter at the mark while no other is under the slip line", () => {
    app.liveLetters = {};
    expect(ripe(state())).toBe(true);
    expect(ripe(state({ d: 94.9 }))).toBe(false);
    expect(ripe(state({ a: 89 }))).toBe(false);
    expect(ripe(state({ a: 90 }))).toBe(true);
    // a locked letter has no say
    expect(ripe(state({ f: 0 }))).toBe(true);
  });

  it("counts the presses of the round being typed", () => {
    app.liveLetters = { d: [60, 60] };
    expect(ripe(state({ d: 90 }))).toBe(true);
    app.liveLetters = { a: [20, 40] };
    expect(ripe(state())).toBe(false);
    app.liveLetters = {};
  });

  it("is never true with every letter open, or without Learn's stats", () => {
    expect(ripe(state({}, 5))).toBe(false);
    expect(ripe(null)).toBe(false);
  });
});

describe("streakBar", () => {
  it("goes to the tenth word first, then to the most there ever were", () => {
    app.streak = { now: 4, best: 4 };
    expect(streakBar()).toEqual({ fill: 0.4, label: "4 words in a row" });
    app.streak = { now: 5, best: 20 };
    expect(streakBar()).toEqual({ fill: 0.25, label: "5 words in a row · best 20" });
    app.streak = { now: 0, best: 0 };
    expect(streakBar().fill).toBe(0);
  });
});
