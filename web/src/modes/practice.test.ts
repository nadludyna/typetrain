import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PracticeStats, Result } from "../core/api-types";
import { Round } from "../core/round";
import { app } from "../core/state.svelte";
import { chaser, practiceSource, roundNews, speedGoal } from "./practice";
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
  return practiceSource().finish(new Round({ mark: () => {}, extras: () => {} }), 30);
}

/** roundAt is what such a round changed. */
const roundAt = async (...round: Parameters<typeof endAt>) => (await endAt(...round)).result?.changes;

describe("the word level after a round of Practice", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
    app.kind = "";
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    app.practice = null;
  });

  it("goes up with a card or down with a word on the line under the text, as the server says", async () => {
    expect(await endAt(1, stats(2, 1))).toMatchObject({ result: { changes: [] }, next: { show: "words", level: 2 } });
    expect(await endAt(2, stats(1, -1))).toMatchObject({
      result: { changes: [{ kind: "back", words: 200 }] },
      next: null,
    });
    expect(await endAt(2, stats(2, 0))).toMatchObject({ result: { changes: [] }, next: null });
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
    app.kind = "";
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
    const { result } = await practiceSource().finish(r, 1);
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

describe("a chase", () => {
  const each = 200; // ms for a key at 60 wpm
  /** caught is when the caret catches whoever types at this share of their usual speed, in seconds. */
  const caught = (share: number, missesEach = Number.POSITIVE_INFINITY) => {
    const race = chaser(60);
    for (let s = 1; ; s++) {
      const typed = (s * 1000 * share) / each;
      if (race.at(s * 1000, Math.floor(typed / missesEach)) >= typed) return s;
    }
  };

  it("lasts under a minute at the usual speed, longer for a faster typist, and mistakes cost time", () => {
    expect(chaser(60).at(0, 0)).toBeLessThan(0);
    expect(caught(1)).toBeGreaterThan(40);
    expect(caught(1)).toBeLessThan(55);
    expect(caught(1.2)).toBeGreaterThan(caught(1) + 10);
    expect(caught(1, 20)).toBeLessThan(caught(1) - 5);
  });

  it("is as long as the typist held out, and the longest one is the record", async () => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
    app.kind = "chase";
    const sent: { kind: string; length: string }[] = [];
    const held = async (before: string) => {
      const now = stats(1, 0);
      now.history.rounds = [{ kind: "chase", length: before, wpm: 60 }] as PracticeStats["history"]["rounds"];
      app.practice = now;
      vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
        if (url.includes("/stats")) return new Response(JSON.stringify(now));
        sent.push(JSON.parse(String(init?.body)));
        return new Response(JSON.stringify({ newGoal: 0, toLearn: false, consistency: null, pairs: [] }));
      });
      const r = new Round({ mark: () => {}, extras: () => {} });
      r.append([["ab"]]);
      r.type("a", 1000);
      r.type("b", 2000); // and then no more keys until it is caught
      return (await practiceSource().finish(r, 12)).result;
    };
    expect(await held("time-9")).toMatchObject({ best: true, changes: [{ kind: "held", seconds: 12 }] });
    expect(await held("time-12")).toMatchObject({ best: false });
    expect(sent[0]).toMatchObject({ kind: "chase", length: "time-12" });
    app.kind = "";
    app.practice = null;
    vi.unstubAllGlobals();
  });
});

describe("the first rounds of Practice", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
    app.kind = "";
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("name the goal that they set, once the last of them is typed", async () => {
    const having = (n: number) => {
      const rounds = Array(n).fill({ wpm: 50 });
      return { ...stats(1, 0), calibrate: 3, history: { rounds, count: n, best: 50, today: 0, since: 0 } };
    };
    expect(await roundAt(1, having(2))).toEqual([]);
    expect(await roundAt(1, having(3))).toEqual([{ kind: "goal", to: 40 }]);
    expect(await roundAt(1, having(4))).toEqual([]);
  });
});

describe("the speed goal in the stats", () => {
  it("is there once the first rounds have set it", () => {
    const having = (n: number) => {
      const rounds = Array(n).fill({ wpm: 50 });
      app.practice = { ...stats(1, 0), calibrate: 3, history: { rounds, count: n, best: 50, today: 0, since: 0 } };
      return speedGoal();
    };
    expect(having(0)).toBeUndefined();
    expect(having(2)).toBeUndefined();
    expect(having(3)).toBe(40);
    app.practice = null; // the stats have not come yet
    expect(speedGoal()).toBeUndefined();
  });
});

describe("roundNews", () => {
  const landed = (changes: RoundResult["changes"] = []): RoundResult => ({
    round: { wpm: 40, accuracy: 96 },
    changes,
    pairs: [],
  });
  afterEach(() => {
    app.practice = null;
  });

  it("is what the round changed first, else that the typist is getting tired", () => {
    app.practice = { ...stats(1, 0), tired: true };
    expect(roundNews(landed([{ kind: "goal", from: 40, to: 50 }]))).toEqual({ text: "goal 40 → 50", good: true });
    expect(roundNews(landed([{ kind: "goal", from: 50, to: 40 }]))).toEqual({ text: "goal 50 → 40", good: false });
    expect(roundNews(landed([{ kind: "back", words: 200 }]))?.good).toBe(false);
    expect(roundNews(landed())?.text).toMatch(/Take a break/);
    expect(roundNews(null)).toBeNull();
  });
});
