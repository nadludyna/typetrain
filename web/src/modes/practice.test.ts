import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PracticeStats, Result } from "../core/api-types";
import { type Pace, Round } from "../core/round";
import { app } from "../core/state.svelte";
import { fillAfter, inTempo, practiceSource, roundNews } from "./practice";
import type { RoundResult } from "./result";

/** What the server says after a round: the place in the word levels that it has moved to. */
const stats = (level: number): PracticeStats => ({
  letters: [],
  goal: 40,
  calibrate: 0,
  step: 5,
  wordLevels: [200, 500, 1000],
  absent: ["qxz", "", ""],
  standing: { level, fill: 0, gain: 1, loss: 1 },
  tempo: {},
  newWords: [],
  difficulties: [],
  history: { rounds: [], count: 5, best: 0, today: 0, since: 0 },
  tired: false,
});

/** endAt ends a round begun at word level 1 or 2. */
async function endAt(from: number, now: PracticeStats) {
  app.practice = stats(from);
  const saved = { newGoal: 0, toLearn: false, consistency: null, pairs: [] };
  vi.stubGlobal("fetch", async (url: string) => new Response(JSON.stringify(url.includes("/stats") ? now : saved)));
  return practiceSource().finish(new Round({ mark: () => {}, extras: () => {} }));
}

describe("how a level fills", () => {
  const tempo = { a: { inside: 100, start: 300 }, b: { inside: 100, start: 300 } };
  const word = (clean: boolean, ...ms: number[]): Pace => ({
    word: "abab".slice(0, ms.length),
    wpm: 60,
    clean,
    presses: ms.map((ms, i) => ({ char: "abab".charAt(i), ms })),
  });
  const filled = (fill: number, ...words: Pace[]) =>
    fillAfter({ standing: { level: 1, fill, gain: 1, loss: 1 }, tempo }, words);

  it("counts a word that took no longer than its letters may, all together, as the server does", () => {
    expect(inTempo(word(true, 300, 100, 100), tempo)).toBe(true);
    expect(inTempo(word(true, 200, 180, 100), tempo)).toBe(true);
    expect(inTempo(word(true, 300, 150, 100), tempo)).toBe(false);
    expect(inTempo(word(true, 0, 150, 100), tempo)).toBe(false); // the first press of a round has no time
    expect(inTempo(word(true, 5000, 5000), {})).toBe(true); // no tempo is known yet
  });

  it("goes up with a right word, down with a mistake, and stays with a slow one", () => {
    const [right, slow, miss] = [word(true, 200, 90), word(true, 900, 90), word(false, 200, 90)];
    expect(filled(40, right, right, slow, right, miss)).toBe(42);
    expect(filled(0, miss, right)).toBe(1);
    expect(filled(99, right, miss, miss)).toBe(100);
  });
});

describe("the word level after a round of Practice", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    app.practice = null;
  });

  it("goes up with a card, as the server says", async () => {
    expect(await endAt(1, stats(2))).toMatchObject({ result: { changes: [] }, next: { show: "words" } });
    expect(await endAt(2, stats(2))).toMatchObject({ result: { changes: [] }, next: null });
  });

  it("is the server's when a round starts, whatever level an older page kept in the browser", async () => {
    vi.stubGlobal("localStorage", { getItem: (key: string) => (key === "tt.level" ? "3" : null), setItem: () => {} });
    const asked: number[] = [];
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (url.includes("/stats")) return new Response(JSON.stringify(stats(2)));
      asked.push(JSON.parse(String(init?.body)).level);
      return new Response(JSON.stringify({ words: [], pairs: [] }));
    });
    app.practice = null; // a fresh page: the text is asked for before the stats have come
    const source = practiceSource();
    await source.start();
    app.practice = stats(3); // the round has moved it
    await source.start();
    expect(asked).toEqual([2, 3]);
  });
});

describe("the end of a round of Practice", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** end is the result of "ab" typed with its keys this many ms apart and the second one wrong, and what was sent. */
  async function end(ms: number) {
    app.practice = stats(1);
    const sent: Result[] = [];
    vi.stubGlobal("fetch", async (url: string, { body }: { body?: string }) => {
      if (url.includes("/stats")) return new Response(JSON.stringify(app.practice));
      sent.push(JSON.parse(body ?? ""));
      return new Response(JSON.stringify({ newGoal: 0, toLearn: false, consistency: null, pairs: [] }));
    });
    const r = new Round({ mark: () => {}, extras: () => {} });
    r.append([["ab"]]);
    r.type("a", 0);
    r.type("x", ms);
    const { result } = await practiceSource().finish(r);
    return { ...result, sent: sent[0] };
  }

  it("is sent with its speed, and without a mistake limit", async () => {
    const { round, sent } = await end(1000);
    expect(round).toMatchObject({ wpm: 12, accuracy: 50 });
    expect(sent).toMatchObject({ struck: false, difficulty: "", length: "words-30", wpm: 12 });
  });

  it("has no speed when its keys came at once", async () => {
    const { round, sent } = await end(8);
    expect(round).toMatchObject({ wpm: 0, accuracy: 50 });
    expect(sent?.wpm).toBe(0); // the server refuses 1500 wpm, and the round with it
  });
});

describe("roundNews", () => {
  const landed = (changes: RoundResult["changes"] = []): RoundResult => ({
    round: { wpm: 40, accuracy: 96 },
    changes,
  });
  afterEach(() => {
    app.practice = null;
  });

  it("is that the typist is getting tired", () => {
    app.practice = stats(1);
    expect(roundNews(landed())).toBeNull();
    app.practice = { ...stats(1), tired: true };
    expect(roundNews(landed())?.text).toMatch(/Take a break/);
    expect(roundNews(null)).toBeNull();
  });
});
