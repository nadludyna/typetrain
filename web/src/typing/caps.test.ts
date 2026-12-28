import { afterEach, describe, expect, it } from "vitest";
import type { LearnStats, Letter, PracticeStats, Round } from "../core/api-types";
import { app } from "../core/state.svelte";
import type { RoundResult } from "../modes/result";
import { boardFull, learnCaps, openCaps, practiceCaps, unchanged } from "./caps";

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
});

describe("learnCaps with locked letters", () => {
  const lock = (open: number) => {
    learn([96, 94, 0, 0, 0]);
    if (!app.learn) throw new Error("no stats");
    app.learn.unlocked = open;
    for (const l of app.learn.letters.slice(open)) l.open = false;
  };

  it("draws a dashed edge on the key that opens next, and locks the rest", () => {
    lock(2);
    const { c, d, e } = learnCaps();
    expect(c).toMatchObject({ ahead: true, closed: false, name: "C" });
    expect(d).toMatchObject({ ahead: false, closed: true, name: "D" });
    expect(e).toMatchObject({ ahead: false, closed: true, name: "E" });
  });

  it("are not on the board of a card between two rounds", () => {
    lock(2);
    expect(Object.keys(openCaps())).toEqual(["a", "b"]);
  });
});

describe("learnCaps after a round", () => {
  it("brings the opened letter onto its key, and lights only the one that opened it", () => {
    learn([95, 96, 0]);
    const landed: RoundResult = {
      round: { wpm: 40, accuracy: 96 },
      changes: [],
      pairs: [],
      opened: { letter: "c", by: "b" },
    };
    const caps = Object.entries(learnCaps(landed));
    expect(caps.filter(([, c]) => c.arrived).map(([key]) => key)).toEqual(["c"]);
    expect(caps.filter(([, c]) => c.filled).map(([key]) => key)).toEqual(["b"]);
    expect(Object.values(learnCaps()).some((c) => c.arrived || c.filled)).toBe(false);
  });

  it("names the keys pressed instead of a letter", () => {
    learn([95, 90]);
    if (app.learn) app.learn.confusions = [{ want: "a", typed: "b", n: 4 }];
    expect(learnCaps().a?.tip).toBe("Instead of A: B 4×.");
    expect(learnCaps().a?.name).toBe("A. 95%. Instead of A: B 4×.");
    expect(learnCaps().b?.tip).toBeUndefined();
  });

  it("offers a letter to practise until the round's first key: a click would lose the round", () => {
    learn([90, 90]);
    expect(learnCaps().a?.pick).toBeDefined();
    expect(learnCaps(null, true).a?.pick).toBeUndefined();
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

  it("has the time of a key on it, and no tip that repeats it", () => {
    practice(60, [260, 0]);
    expect(practiceCaps().a).toMatchObject({ num: "260", unit: "ms", tip: undefined, name: "A. 260 ms" });
    expect(practiceCaps().b).toMatchObject({ num: undefined, tip: undefined, name: "B" });
  });

  it("changes the key of every letter typed, one with no time yet too", () => {
    practice(60, [260, 0, 0]);
    if (app.practice?.letters[1]) app.practice.letters[1].count = 1; // the first press of a round has no time
    const { b, c } = practiceCaps();
    expect(b?.fill).toBeGreaterThan(0.1);
    expect(c?.fill).toBe(0);
  });

  it("puts a letter that no word of the level has out of play, until it is typed", () => {
    practice(60, [260, 0, 0]);
    if (app.practice) app.practice.absent = ["ab"];
    const { a, b, c } = practiceCaps();
    expect([a?.closed, b?.closed, c?.closed]).toEqual([false, true, false]);
  });

  it("measures against no goal while the first rounds look for one: every typed key has the same low fill", () => {
    practice(30, [120, 390, 0], 3);
    const { a, b, c } = practiceCaps();
    expect(a?.fill).toBeGreaterThan(0);
    expect(a?.fill).toBeLessThan(0.5);
    expect(b?.fill).toBe(a?.fill);
    expect(c?.fill).toBe(0);
  });

  it("says after a round what its slow pairs took on their keys, and of a pair with mistakes how many", () => {
    practice(60, [200, 210, 220]);
    const tips = (pairs: RoundResult["pairs"]) => {
      const caps = practiceCaps({ round: { wpm: 0, accuracy: 0 }, changes: [], pairs });
      return [caps.a?.tip, caps.b?.tip, caps.c?.tip];
    };
    const [a, b, c] = tips([{ pair: "ab", was: 420, now: 90.4 }]);
    expect(a).toBe("ab: 90 ms.");
    expect(b).toBe("ab: 90 ms.");
    expect(c).toBeUndefined();
    expect(tips([{ pair: "ab", misses: true, was: 6, now: 1 }])[1]).toBe("ab: 1 mistake.");
    expect(tips([{ pair: "ab", misses: true, was: 6, now: 5 }])[1]).toBe("ab: 5 mistakes.");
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
    const before = { a: { fill: 1, pick: () => {} }, b: { fill: 0.5 }, c: { fill: 1, num: "2" } };
    const now = unchanged(before, { a: { fill: 1, pick: () => {} }, b: { fill: 0.6 }, c: { fill: 1 } });
    expect(now.a).toBe(before.a);
    expect(now.b).toEqual({ fill: 0.6 });
    expect(now.c).toEqual({ fill: 1 });
  });
});
