import { afterEach, describe, expect, it } from "vitest";
import type { LearnStats, Letter, PracticeStats, Round } from "../core/api-types";
import { app } from "../core/state.svelte";
import { aboutName, learnLetter, nextPairs, pairsLabel, pairsNow, pairsSign, practiceLetter } from "../modes/about";
import type { RoundResult } from "../modes/result";
import { boardFull, explain, learnCaps, openCaps, practiceCaps, unchanged } from "./caps";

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
    mastery: 95,
    fillFrom: 80,
  } as LearnStats;
};
const practice = (goal: number, ms: number[], calibrate = 0) => {
  app.practice = {
    goal,
    calibrate,
    absent: [""],
    wordLevels: [200],
    history: { rounds: [] as Round[] },
    letters: ms.map((avgMs, i) => letter(String.fromCharCode(97 + i), { avgMs, count: avgMs ? 50 : 0 })),
  } as PracticeStats;
};

afterEach(() => {
  app.learn = app.practice = null;
});

describe("learnCaps", () => {
  it("runs the line of a letter just short of the mark nearly to its end, and only of one at the mark to the end", () => {
    learn([94, 95, 88, 80]);
    const fill = Object.values(learnCaps()).map((c) => c.fill);
    expect(fill[0]).toBeGreaterThan(0.75);
    expect(fill[0]).toBeLessThan(0.85); // the corner of the key hides the last tenth: more would look finished
    expect(fill[1]).toBe(1);
    expect(fill[2]).toBeLessThan(fill[0] ?? 0);
    expect(fill[3]).toBeLessThan(fill[2] ?? 0);
  });

  it("runs a typed key's line about as far as its number says, and only an untyped one has not left", () => {
    learn([79, 77, 65, 30, 0]);
    if (app.learn) app.learn.letters.push(letter("z", { level: 0, count: 0 }));
    const { z, ...typed } = learnCaps();
    expect(z?.fill).toBe(0);
    for (const cap of Object.values(typed)) {
      expect(cap.fill, cap.num).toBeGreaterThanOrEqual(0.1);
      expect(Math.abs((cap.fill ?? 0) - parseInt(cap.num ?? "", 10) / 100), cap.num).toBeLessThan(0.2);
    }
  });

  it("marks what a round changed on a key, but not the first level of a letter, which its number says already", () => {
    learn([96, 71, 88]);
    const landed: RoundResult = {
      round: { wpm: 40, accuracy: 96 },
      changes: [],
      pairs: [],
      letters: [
        { char: "a", d: 3 },
        { char: "b", d: 71 },
        { char: "c", d: -2 },
      ],
    };
    const { a, b, c } = learnCaps(landed);
    expect(a).toMatchObject({ gain: "+3%", filled: true });
    expect(b).toMatchObject({ gain: undefined, filled: false, num: "71%" });
    expect(c).toMatchObject({ gain: "−2%", filled: false });
  });
});

describe("learnCaps with locked letters", () => {
  const lock = (open: number) => {
    learn([96, 94, 0, 0, 0]);
    if (!app.learn) throw new Error("no stats");
    app.learn.unlocked = open;
    for (const l of app.learn.letters.slice(open)) l.open = false;
  };

  it("says on every locked key when it opens, and draws only the next one's edge", () => {
    lock(2);
    const { c, d, e } = learnCaps();
    expect(c).toMatchObject({ ahead: true, closed: false, tip: "Opens next" });
    expect(d).toMatchObject({ ahead: false, closed: true, tip: "Opens after 1 more letter" });
    expect(e).toMatchObject({ ahead: false, closed: true, tip: "Opens after 2 more letters" });
    // in the stats the screen says it, so the key has only its name
    expect(learnCaps(null, true).e).toMatchObject({ tip: undefined, name: expect.stringContaining("Opens after 2") });
  });

  it("are not on the board of a card between two rounds", () => {
    lock(2);
    expect(Object.keys(openCaps())).toEqual(["a", "b"]);
  });
});

describe("learnCaps after a round", () => {
  it("shows what the round changed, and lights only a key that it brought to the mark", () => {
    learn([95, 96, 90, 88]);
    const landed = {
      letters: [
        { char: "a", d: 3 },
        { char: "b", d: 1 },
        { char: "c", d: -2 },
      ],
    } as RoundResult;
    const { a, b, c, d } = learnCaps(landed);
    expect(a).toMatchObject({ gain: "+3%", filled: true });
    expect(b).toMatchObject({ gain: "+1%", filled: false }); // it was at the mark before
    expect(c).toMatchObject({ gain: "−2%", filled: false });
    expect(d?.gain).toBeUndefined();
    // the change is on the key, so it is in its name too
    expect(a?.name).toMatch(/^A\. .*[^.]\. this round: \+3%\.$/);
    expect(learnCaps(landed, true).c?.name).toMatch(/[^.]\. this round: −2%\.$/);
    expect(d?.name).not.toContain("this round");
  });

  it("offers a letter to practise until the round's first key: a click would lose the round", () => {
    learn([90, 90]);
    expect(learnCaps().a?.pick).toBeDefined();
    expect(learnCaps(null, false, true).a?.pick).toBeUndefined();
  });
});

describe("practiceCaps", () => {
  it("never takes a line back because the others got faster", () => {
    practice(60, [250, 250, 250]);
    const before = practiceCaps().a?.fill;
    practice(60, [250, 90, 90]);
    expect(practiceCaps().a?.fill).toBe(before);
  });

  it("has left with a typed key, however slow", () => {
    practice(60, [900]);
    expect(practiceCaps().a?.fill).toBeCloseTo(0.12);
  });

  it("says how fast a key is, or that it is not timed yet, and the pace of the goal", () => {
    practice(60, [260, 0]);
    expect(practiceCaps().a?.tip).toBe("A: 260 ms a press. Goal: 200 ms, which is 60 wpm.");
    expect(practiceCaps().b?.tip).toBe("B: not timed yet. Goal: 200 ms, which is 60 wpm.");
  });

  it("changes the key of every letter typed, one with no time yet too", () => {
    practice(60, [260, 0, 0]);
    if (app.practice?.letters[1]) app.practice.letters[1].count = 1; // the first press of a round has no time
    const { b, c } = practiceCaps();
    expect(b?.fill).toBeGreaterThan(0.1);
    expect(c?.fill).toBe(0);
    expect(b?.tip).toBe("B: not timed yet. Goal: 200 ms, which is 60 wpm.");
  });

  it("puts a letter that no word of the level has out of play, until it is typed", () => {
    practice(60, [260, 0, 0]);
    if (app.practice) app.practice.absent = ["ab"];
    const { a, b, c } = practiceCaps();
    expect([a?.closed, b?.closed, c?.closed]).toEqual([false, true, false]);
    expect(b?.tip).toBe("B: not in the 200 most common words.");
    expect(c?.tip).toBe("C: not timed yet. Goal: 200 ms, which is 60 wpm.");
  });

  it("names no goal while the first rounds measure for one: every typed key has the same low fill", () => {
    practice(30, [120, 390, 0], 3);
    const { a, b, c } = practiceCaps();
    expect(a?.fill).toBeGreaterThan(0);
    expect(a?.fill).toBeLessThan(0.5);
    expect(b?.fill).toBe(a?.fill);
    expect(c?.fill).toBe(0);
    expect(a?.tip).toBe("A: 120 ms a press.");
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
    app.leans.practice.pairs = pairs.map(([pair, cost]) => ({ pair, cost }));
  };
  const chips = (caps: ReturnType<typeof learnCaps>) =>
    Object.fromEntries(Object.entries(caps).flatMap(([k, c]) => (c.pair ? [[k, c.pair.text]] : [])));

  it("puts a letter's pairs on their other key, a doubled letter on its own, and what was hit instead of it", () => {
    known([
      ["ab", 400],
      ["aa", 380],
      ["cd", 360],
    ]);
    const of = practiceLetter("a");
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
    const { caps, only } = explain(practiceCaps(null, true), null, { slips: [], pairs: nextPairs(null) });
    expect(chips(caps)).toEqual({ b: "bb 380", a: "ab 400", d: "cd ad" });
    expect(only).toBe("");
  });

  it("counts the mistakes of a pair that is weak by them, and says what the numbers are", () => {
    known([["ab", 400]]);
    app.leans.practice.pairs.push({ pair: "cd", cost: 6, misses: true });
    const { caps } = explain(practiceCaps(null, true), null, { slips: [], pairs: nextPairs(null) });
    expect(chips(caps)).toEqual({ b: "ab 400", d: "cd 6×" });
    expect(pairsLabel(nextPairs(null))).toBe("weak pairs, ms, mistakes");
    expect(pairsLabel(nextPairs(null).slice(0, 1))).toBe("weak pairs, ms");
    expect(pairsLabel(nextPairs(null).slice(1))).toBe("weak pairs, mistakes");
    // the example beside that has its number only where all of them count the same
    expect([nextPairs(null), nextPairs(null).slice(1), []].map(pairsSign)).toEqual(["ab", "cd 6×", ""]);
    const c = practiceLetter("c", {
      round: { wpm: 0, accuracy: 0 },
      changes: [],
      pairs: [{ pair: "cd", misses: true, was: 6, now: 1 }],
    });
    expect(c && pairsNow(c)).toBe("this round: cd 1×");
    expect(c && aboutName(c)).toContain("weak pairs: cd 6×. this round: cd 1×.");
  });

  it("names a pair by its letters alone on a key that also shows how often it was hit instead", () => {
    known([["ac", 400]]);
    const of = practiceLetter("a");
    const a = () =>
      explain(practiceCaps(null, true), of && { ...of, pairs: nextPairs(null) }, { slips: [], pairs: [] });
    expect(a().caps.c).toMatchObject({ slips: 4, pair: { text: "ac" } });
    app.leans.practice.pairs = [{ pair: "ac", cost: 6, misses: true }];
    expect(a().caps.c).toMatchObject({ slips: 4, pair: { text: "ac" } });
  });

  it("has room on such a key for one pair, the one the line above names, and for a short change after a round", () => {
    known([
      ["ca", 400],
      ["ac", 380],
    ]);
    const of = practiceLetter("a");
    const shown = (n: number, gain: string) => {
      const about = of && { ...of, slips: [{ key: "c", n }], pairs: nextPairs(null) };
      return explain({ c: { fill: 1, gain } }, about, { slips: [], pairs: [] }).caps.c;
    };
    expect(pairsSign(nextPairs(null))).toBe("ca 400");
    expect(shown(4, "+2%")).toMatchObject({ slips: 4, pair: { text: "ca" } });
    known([]);
    if (of) of.pairs = [];
    const gain = (n: number, gain: string) =>
      explain({ c: { fill: 1, gain } }, of && { ...of, slips: [{ key: "c", n }] }, { slips: [], pairs: [] }).caps.c
        ?.gain;
    expect([gain(4, "+2%"), gain(16, "-6%"), gain(4, "-12%")]).toEqual(["+2%", undefined, undefined]);
  });

  it("names the mistakes of a round's pair on its keys as many as there were", () => {
    practice(60, [200, 210]);
    const tip = (now: number) => {
      const pairs = [{ pair: "ab", misses: true, was: 6, now }];
      return practiceCaps({ round: { wpm: 0, accuracy: 0 }, changes: [], pairs }).b?.tip;
    };
    expect(tip(1)).toMatch(/ ab: 1 mistake\.$/);
    expect(tip(5)).toMatch(/ ab: 5 mistakes\.$/);
  });

  it("after a round names the pairs of the next one, and of the round's own what they took before it and in it", () => {
    known([
      ["ab", 400],
      ["cd", 360],
    ]);
    const pairs = [
      { pair: "ab", was: 420, now: 90 },
      { pair: "bd", was: 300, now: 280 },
    ];
    const landed: RoundResult = { round: { wpm: 0, accuracy: 0 }, changes: [], pairs };
    const ab = { pair: "ab", n: 420, unit: "ms", now: 90, next: true };
    expect(nextPairs(landed)).toEqual([ab, { pair: "cd", n: 360, unit: "ms", now: null, next: true }]);
    expect(practiceLetter("b", landed)?.pairs).toEqual([ab, { pair: "bd", n: 300, unit: "ms", now: 280, next: false }]);
  });

  it("names Learn's own pairs in Learn", () => {
    known([["ab", 400]]);
    app.leans.learn.pairs = [{ pair: "ac", cost: 500 }];
    expect(learnLetter("a")?.pairs).toMatchObject([{ pair: "ac", n: 500 }]);
  });

  it("knows nothing of a key that is no letter, and of a locked letter in Learn when its turn comes", () => {
    known([]);
    if (!app.learn) throw new Error("no stats");
    app.learn.unlocked = 2;
    app.learn.focus = "b";
    for (const l of app.learn.letters.slice(2)) l.open = false;
    expect(learnLetter(";")).toBeNull();
    // it opens by another letter's number, not by its own
    expect(learnLetter("c")).toMatchObject({
      ahead: 1,
      pick: false,
      goal: { says: "opens next when B reaches", at: "95%" },
    });
    const c = learnLetter("c");
    expect(c && aboutName(c)).toMatch(/^C\. opens next when B reaches 95%\. /);
    expect(learnLetter("d")).toMatchObject({ ahead: 2, pick: false, goal: null });
    expect(practiceLetter("d")).toMatchObject({ level: 88, ahead: 0 });
  });
});
