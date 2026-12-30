import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PracticeStats, Result } from "../core/api-types";
import { Round } from "../core/round";
import { app } from "../core/state.svelte";
import { chaser, lengths, practiceSource, roundNews, setStep, speedGoal } from "./practice";
import type { RoundResult } from "./result";

/** What the server says after a round: the place in the word levels that it has moved to. */
const stats = (level: number, moved: number): PracticeStats => ({
  letters: [],
  goal: 40,
  calibrate: 0,
  step: 5,
  goals: [],
  wordLevels: [200, 500, 1000],
  absent: ["qxz", "", ""],
  standing: { level, passes: 0, fails: 0, moved, passAccuracy: 96, passesUp: 2 },
  newWords: [],
  owned: [],
  difficulties: [],
  sprints: [15, 30],
  history: { rounds: [], count: 5, best: 0, today: 0, since: 0 },
  tired: false,
});

/** endAt ends a round at word level 1 or 2. */
async function endAt(from: number, now: PracticeStats, whileSaving = () => {}, here = true) {
  app.level = from;
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.endsWith("/results")) whileSaving();
    const saved = { newGoal: 0, toLearn: false, consistency: null, pairs: [] };
    return new Response(JSON.stringify(url.includes("/stats") ? now : saved));
  });
  const source = practiceSource();
  return source.finish(new Round({ mark: () => {}, extras: () => {} }), () => here, 30);
}

/** roundAt is what such a round changed. */
const roundAt = async (...round: Parameters<typeof endAt>) => (await endAt(...round)).result?.changes;

describe("the word level after a round of Practice", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
    app.kind = "";
    app.practice = null;
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("goes up with a card or down with a word on the line under the text, as the server says", async () => {
    expect(await endAt(1, stats(2, 1))).toMatchObject({ result: { changes: [] }, next: { show: "words", level: 2 } });
    expect(app.level).toBe(2);
    expect(await endAt(2, stats(1, -1))).toMatchObject({
      result: { changes: [{ kind: "back", words: 200 }] },
      next: null,
    });
    expect(app.level).toBe(1);
  });

  it("stays when the server moved nothing, after a sprint, and when another one was picked meanwhile", async () => {
    expect(await roundAt(1, stats(2, 0))).toEqual([]);
    expect(app.level).toBe(1);
    app.kind = "sprint";
    expect(await roundAt(1, stats(2, 1))).toEqual([]);
    expect(app.level).toBe(1);
    app.kind = "";
    const pickThird = () => {
      app.level = 3;
    };
    expect(await roundAt(1, stats(2, 1), pickThird)).toEqual([]);
    expect(app.level).toBe(3);
  });

  it("stays when another round is on the screen by the time this one is saved", async () => {
    expect(await roundAt(1, stats(2, 1), undefined, false)).toEqual([]);
    expect(app.level).toBe(1);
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
    const { result } = await practiceSource().finish(r, () => true, 1);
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
      return (await practiceSource().finish(r, () => true, 12)).result;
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

describe("a speed goal picked by hand", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("goes to the server one at a time, the last as soon as the one before is answered, without those between", async () => {
    app.practice = stats(1, 0);
    const sent: number[] = [];
    vi.stubGlobal("fetch", async (url: string, { body }: { body?: string }) => {
      if (!url.endsWith("/step")) return new Response(JSON.stringify({ ...stats(1, 0), step: sent.at(-1) }));
      sent.push(JSON.parse(body ?? "").step);
      await new Promise((r) => setTimeout(r, 100));
      return new Response("{}");
    });
    for (const step of [6, 7, 8]) {
      setStep(step);
      await vi.advanceTimersByTimeAsync(10);
    }
    expect(sent).toEqual([6]);
    await vi.advanceTimersByTimeAsync(80);
    expect(sent).toEqual([6, 8]);
    expect(app.practice.step).toBe(8);
    await vi.advanceTimersByTimeAsync(5000);
    expect(sent).toEqual([6, 8]);
    expect(app.practice.step).toBe(8);
  });

  it("goes back to the last one the server took when the next one is not saved", async () => {
    app.practice = stats(1, 0);
    let sent = 0;
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.endsWith("/step")) return new Response("{}", { status: ++sent === 1 ? 200 : 500 });
      await new Promise((r) => setTimeout(r, 2000)); // the stats of the first goal are slow
      return new Response(JSON.stringify(stats(1, 0)));
    });
    setStep(6);
    await vi.advanceTimersByTimeAsync(100);
    setStep(7);
    expect(app.practice.step).toBe(7);
    await vi.advanceTimersByTimeAsync(5000);
    expect(sent).toBe(2);
    expect(app.practice?.step).toBe(6);
  });

  it("goes back to the present one, not to an older one whose save was overtaken", async () => {
    app.practice = stats(1, 0);
    let sent = 0;
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.endsWith("/step")) {
        sent++;
        if (sent === 1) await new Promise((r) => setTimeout(r, 3000)); // slow
        return new Response("{}", { status: sent === 3 ? 500 : 200 });
      }
      return new Response(JSON.stringify({ ...stats(1, 0), step: 7 }));
    });
    setStep(6);
    await vi.advanceTimersByTimeAsync(600);
    setStep(7);
    await vi.advanceTimersByTimeAsync(5000);
    setStep(8);
    await vi.advanceTimersByTimeAsync(5000);
    expect(sent).toBe(3);
    expect(app.practice?.step).toBe(7);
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
    expect(roundNews(landed([{ kind: "back", words: 200 }]))?.good).toBe(false);
    expect(roundNews(landed())?.text).toMatch(/Take a break/);
    expect(roundNews(null)).toBeNull();
  });
});

describe("lengths", () => {
  it("is every length in words, then the seconds the server offers", () => {
    expect(lengths(stats(1, 0)).map(({ kind, n }) => `${kind} ${n}`)).toEqual([
      "words 15",
      "words 30",
      "words 60",
      "time 15",
      "time 30",
    ]);
  });
});
