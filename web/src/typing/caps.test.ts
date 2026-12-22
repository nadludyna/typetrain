import { afterEach, describe, expect, it } from "vitest";
import type { LearnStats, Letter, PracticeStats } from "../core/api-types";
import { app } from "../core/state.svelte";
import { about, slowPairs } from "../modes/about";
import type { RoundResult } from "../modes/result";
import { boardFull, explain, learnCaps, practiceCaps, unchanged } from "./caps";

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
  app.practice = {
    goal,
    letters: ms.map((avgMs, i) => letter(String.fromCharCode(97 + i), { avgMs })),
  } as PracticeStats;
};

afterEach(() => {
  app.learn = app.practice = null;
});

describe("learnCaps", () => {
  it("draws a letter just short of the mark nearly full, and only one at the mark to the brim", () => {
    learn([94, 95, 88, 80]);
    const fill = Object.values(learnCaps()).map((c) => c.fill);
    expect(fill[0]).toBeGreaterThan(0.8);
    expect(fill[0]).toBeLessThan(1);
    expect(fill[1]).toBe(1);
    expect(fill[2]).toBeLessThan(fill[0] ?? 0);
    expect(fill[3]).toBeLessThan(fill[2] ?? 0);
  });

  it("fills a typed key about as high as its number says, and leaves only an untyped one empty", () => {
    learn([79, 77, 65, 30, 0]);
    if (app.learn) app.learn.letters.push(letter("z", { level: 0, count: 0 }));
    const { z, ...typed } = learnCaps();
    expect(z?.fill).toBe(0);
    for (const cap of Object.values(typed)) {
      expect(cap.fill, cap.num).toBeGreaterThanOrEqual(0.1);
      expect(Math.abs(cap.fill - parseInt(cap.num ?? "", 10) / 100), cap.num).toBeLessThan(0.2);
    }
  });

  it("marks what a round changed on a key, but not the first level of a letter, which its number says already", () => {
    learn([96, 71, 88]);
    const landed = {
      letters: [
        { char: "a", now: 96, d: 3 },
        { char: "b", now: 71, d: 71 },
        { char: "c", now: 88, d: -2 },
      ],
    } as RoundResult;
    const { a, b, c } = learnCaps(landed);
    expect(a).toMatchObject({ gain: "+3", filled: true });
    expect(b).toMatchObject({ gain: undefined, filled: false, num: "71%" });
    expect(c).toMatchObject({ gain: "−2", filled: false });
  });
});

describe("practiceCaps", () => {
  it("never empties a key because the others got faster", () => {
    practice(60, [250, 250, 250]);
    const before = practiceCaps().a?.fill;
    practice(60, [250, 90, 90]);
    expect(practiceCaps().a?.fill).toBe(before);
  });

  it("does not empty a typed key, however slow", () => {
    practice(60, [900]);
    expect(practiceCaps().a?.fill).toBeCloseTo(0.1);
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

describe("explain", () => {
  const known = (pairs: [string, number][]) => {
    learn([96, 94, 90, 88]);
    if (app.learn) app.learn.confusions = [{ want: "a", typed: "c", n: 4 }];
    practice(60, [200, 210, 220, 230]);
    if (app.practice) app.practice.pairs = pairs.map(([pair, cost]) => ({ pair, cost, count: 20 }));
  };
  const chips = (caps: ReturnType<typeof learnCaps>) =>
    Object.fromEntries(Object.entries(caps).flatMap(([k, c]) => (c.pair ? [[k, c.pair.text]] : [])));

  it("puts a letter's pairs on their other key, a doubled letter on its own, and what was hit instead of it", () => {
    known([
      ["ab", 400],
      ["aa", 380],
      ["cd", 360],
    ]);
    const of = about("a", "practice");
    expect(of).toMatchObject({ level: 96, ms: 200, presses: 50, slips: [{ key: "c", n: 4 }] });
    const { caps, only } = explain(practiceCaps(null, true), of, { slips: [], pairs: [] });
    expect(chips(caps)).toEqual({ a: "aa 380", b: "ab 400" });
    expect(caps.c?.slips).toBe(4);
    expect([...only].sort().join("")).toMatch(/^a+bc$/);
  });

  it("with no letter pointed at names each pair on one key, two that meet without their times, and dims nothing", () => {
    known([
      ["ab", 400],
      ["bb", 380],
      ["cd", 360],
      ["ad", 350],
    ]);
    const { caps, only } = explain(practiceCaps(null, true), null, { slips: [], pairs: slowPairs("practice", null) });
    expect(chips(caps)).toEqual({ b: "bb 380", a: "ab 400", d: "cd ad" });
    expect(only).toBe("");
  });

  it("after a round names the pairs the next one brings more of and keeps their usual time, not the round's", () => {
    known([["ab", 400]]);
    const landed = { next: ["ab"], pairs: [{ pair: "ab", was: 420, now: 90, count: 3 }] } as RoundResult;
    expect(slowPairs("practice", landed)).toEqual([{ pair: "ab", ms: 400, now: 90, next: true }]);
  });

  it("knows nothing of a key that is no letter, nor of a locked letter in Learn but the next one", () => {
    known([]);
    if (!app.learn) throw new Error("no stats");
    app.learn.unlocked = 2;
    for (const l of app.learn.letters.slice(2)) l.open = false;
    expect(about(";", "learn")).toBeNull();
    expect(about("c", "learn")?.ahead).toBe(true);
    expect(about("d", "learn")).toBeNull();
    expect(about("d", "practice")).toMatchObject({ level: 88, ahead: false });
  });
});
