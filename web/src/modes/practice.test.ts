import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PracticeStats, Result } from "../core/api-types";
import { Round } from "../core/round";
import { app } from "../core/state.svelte";
import { measured, practiceSource, setStep, speedGoal } from "./practice";
import { VALUE } from "./result";

/** What the server says after a round: the place in the word levels that it has moved to. */
const stats = (level: number, moved: number): PracticeStats => ({
  letters: [],
  goal: 40,
  calibrate: 0,
  step: 5,
  lastStep: 0,
  goals: [],
  wordLevels: [200, 500, 1000],
  standing: { level, passes: 0, fails: 0, moved, passAccuracy: 96, passesUp: 2, failsDown: 2 },
  pairs: [],
  owned: [],
  difficulties: [],
  sprints: [15, 30],
  history: { rounds: [], count: 5, best: 0, today: 0, since: 0 },
  profile: { presses: 0, rate: 0, fingers: [], weak: "", letters: [] },
  tired: false,
});

/** roundAt ends a round at word level 1 or 2 and returns what it changed. */
async function roundAt(from: number, now: PracticeStats, whileSaving = () => {}, here = true) {
  app.level = from;
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.endsWith("/results")) whileSaving();
    const saved = { newGoal: 0, toLearn: false, consistency: null, pairs: [], next: [] };
    return new Response(JSON.stringify(url.includes("/stats") ? now : saved));
  });
  const source = practiceSource();
  const end = await source.finish(new Round({ mark: () => {}, extras: () => {} }), () => here);
  return end && "result" in end ? end.result.changes : null;
}

describe("the word level after a round of Practice", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
    app.kind.practice = "";
    app.practice = null;
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("goes up or down as the server says, and the round says so", async () => {
    expect(await roundAt(1, stats(2, 1))).toContainEqual({ kind: "level", up: true, words: 500 });
    expect(app.level).toBe(2);
    expect(await roundAt(2, stats(1, -1))).toContainEqual({ kind: "level", up: false, words: 200 });
    expect(app.level).toBe(1);
  });

  it("stays when the server moved nothing, after a sprint, and when another one was picked meanwhile", async () => {
    expect(await roundAt(1, stats(2, 0))).toEqual([]);
    expect(app.level).toBe(1);
    app.kind.practice = "sprint";
    expect(await roundAt(1, stats(2, 1))).toEqual([]);
    expect(app.level).toBe(1);
    app.kind.practice = "";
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

describe("a round of Practice that its mistake limit ended", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
    app.kind.practice = "";
    app.difficulty = "master";
  });
  afterEach(() => {
    app.difficulty = "";
    vi.unstubAllGlobals();
  });

  /** end is the result of "ab" typed with its keys this many ms apart and the second one wrong, after these whole rounds. */
  async function end(ms: number, before: number[], more: Partial<PracticeStats> = {}) {
    const rounds = before.map((wpm) => ({
      wpm,
      accuracy: 100,
      mode: "practice",
      length: "",
      chars: 0,
      finishedAt: "",
    }));
    const history = { rounds, count: before.length + 1, best: 0, today: 0, since: 0 };
    app.practice = { ...stats(1, 0), difficulties: [{ name: "master", mistakes: 1 }], history, ...more };
    const sent: Result[] = [];
    vi.stubGlobal("fetch", async (url: string, { body }: { body?: string }) => {
      if (url.includes("/stats")) return new Response(JSON.stringify(app.practice));
      sent.push(JSON.parse(body ?? ""));
      return new Response(JSON.stringify({ newGoal: 0, toLearn: false, consistency: null, pairs: [], next: [] }));
    });
    const r = new Round({ mark: () => {}, extras: () => {} });
    r.append([["ab"]]);
    r.type("a", 0);
    r.type("x", ms);
    const { result } = await practiceSource().finish(r, () => true);
    return { ...result, sent: sent[0] };
  }

  it("has not reached the goal, however fast", async () => {
    const { reached, round, sent } = await end(1000, [], { goal: 10 });
    expect(round).toMatchObject({ wpm: 12, accuracy: 50 });
    expect(reached).toBe(false);
    expect(sent).toMatchObject({ struck: true, difficulty: "master", wpm: 12 });
    expect((await end(1000, [], { goal: 10, difficulties: [] })).reached).toBe(true); // the same round without the limit
  });

  it("has no speed when two keys at once ended it", async () => {
    const { round, sent } = await end(8, []);
    expect([VALUE.speed(round), VALUE.accuracy(round)]).toEqual([null, 50]);
    expect(sent?.wpm).toBe(0); // the server refuses 1500 wpm, and the round with it
  });

  it("is not one of the first rounds, which set the goal", async () => {
    const measuring = async (before: number) => {
      const { changes } = await end(1000, Array(before).fill(50), { calibrate: 3 });
      return changes.find((c) => c.kind === "measuring");
    };
    expect(await measuring(0)).toEqual({ kind: "measuring", n: 0, of: 3 });
    expect(await measuring(2)).toEqual({ kind: "measuring", n: 2, of: 3 });
    expect(await measuring(3)).toBeUndefined();
  });
});

describe("the first rounds of Practice", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
    app.kind.practice = "";
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("are counted while they measure the speed; the last of them names the goal that they set", async () => {
    const having = (n: number) => {
      const rounds = Array(n).fill({ wpm: 50 });
      return { ...stats(1, 0), calibrate: 3, history: { rounds, count: n, best: 50, today: 0, since: 0 } };
    };
    expect(await roundAt(1, having(2))).toEqual([{ kind: "measuring", n: 2, of: 3 }]);
    expect(await roundAt(1, having(3))).toEqual([{ kind: "goal", to: 40 }]);
    expect(await roundAt(1, having(4))).toEqual([]);
  });
});

describe("the speed goal in the stats", () => {
  it("is there once the first rounds have set it; until then they are counted", () => {
    const having = (n: number) => {
      const rounds = Array(n).fill({ wpm: 50 });
      app.practice = { ...stats(1, 0), calibrate: 3, history: { rounds, count: n, best: 50, today: 0, since: 0 } };
      return [speedGoal(), measured()];
    };
    expect(having(0)).toEqual([undefined, { n: 0, of: 3 }]);
    expect(having(2)).toEqual([undefined, { n: 2, of: 3 }]);
    expect(having(3)).toEqual([40, null]);
    app.practice = null; // the stats have not come yet
    expect([speedGoal(), measured()]).toEqual([undefined, null]);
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
