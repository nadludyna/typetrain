import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PracticeStats, Result } from "../core/api-types";
import { Round } from "../core/round";
import { app } from "../core/state.svelte";
import { practiceSource, roundNews } from "./practice";
import type { RoundResult } from "./result";

/** What the server says after a round: the place in the word levels that it has moved to. */
const stats = (level: number, moved: number): PracticeStats => ({
  letters: [],
  goal: 40,
  calibrate: 0,
  step: 5,
  wordLevels: [200, 500, 1000],
  absent: ["qxz", "", ""],
  standing: { level, passes: 0, fails: 0, moved, passAccuracy: 96, passesUp: 2 },
  newWords: [],
  difficulties: [],
  history: { rounds: [], count: 5, best: 0, today: 0, since: 0 },
  tired: false,
});

/** endAt ends a round begun at word level 1 or 2. */
async function endAt(from: number, now: PracticeStats) {
  app.practice = stats(from, 0);
  const saved = { newGoal: 0, toLearn: false, consistency: null, pairs: [] };
  vi.stubGlobal("fetch", async (url: string) => new Response(JSON.stringify(url.includes("/stats") ? now : saved)));
  return practiceSource().finish(new Round({ mark: () => {}, extras: () => {} }));
}

describe("the word level after a round of Practice", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    app.practice = null;
  });

  it("goes up with a card or down with a word on the line under the text, as the server says", async () => {
    expect(await endAt(1, stats(2, 1))).toMatchObject({ result: { changes: [] }, next: { show: "words" } });
    expect(await endAt(2, stats(1, -1))).toMatchObject({
      result: { changes: [{ kind: "back", level: 1 }] },
      next: null,
    });
    // an empty round has no mistake; at the last level there is nothing left to pass
    expect(await endAt(2, stats(2, 0))).toMatchObject({
      result: { changes: [{ kind: "round", passed: true }] },
      next: null,
    });
    expect(await endAt(3, stats(3, 0))).toMatchObject({ result: { changes: [] }, next: null });
  });

  it("is the server's when a round starts, whatever level an older page kept in the browser", async () => {
    vi.stubGlobal("localStorage", { getItem: (key: string) => (key === "tt.level" ? "3" : null), setItem: () => {} });
    const asked: number[] = [];
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (url.includes("/stats")) return new Response(JSON.stringify(stats(2, 0)));
      asked.push(JSON.parse(String(init?.body)).level);
      return new Response(JSON.stringify({ words: [], pairs: [] }));
    });
    app.practice = null; // a fresh page: the text is asked for before the stats have come
    const source = practiceSource();
    await source.start();
    app.practice = stats(3, 1); // the round has moved it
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
    app.practice = stats(1, 0);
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

  it("is a level lost, else that the typist is getting tired, else whether the round has passed", () => {
    app.practice = stats(1, 0);
    expect(roundNews(landed([{ kind: "round", passed: true }]))).toEqual({ text: "Round passed", good: true });
    expect(roundNews(landed([{ kind: "round", passed: false }]))).toEqual({
      text: "Not passed: accuracy under 96%",
      good: false,
    });
    expect(roundNews(landed())).toBeNull();
    app.practice = { ...stats(1, 0), tired: true };
    expect(roundNews(landed([{ kind: "back", level: 1 }]))).toEqual({ text: "back to level 1", good: false });
    expect(roundNews(landed([{ kind: "round", passed: true }]))?.text).toMatch(/Take a break/);
    expect(roundNews(null)).toBeNull();
  });
});
