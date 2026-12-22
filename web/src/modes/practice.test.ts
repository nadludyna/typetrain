import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PracticeStats } from "../core/api-types";
import { Round } from "../core/round";
import { app } from "../core/state.svelte";
import { practiceSource, setStep } from "./practice";

/** What the server says after a round: the place in the word levels that it has moved to. */
const stats = (level: number, moved: number): PracticeStats => ({
  letters: [],
  goal: 40,
  calibrate: 0,
  step: 5,
  lastStep: 0,
  goals: [],
  wordLevels: [200, 500, 1000],
  standing: { level, passes: 0, fails: 0, moved, passesUp: 2, failsDown: 2 },
  pairs: [],
  owned: [],
  difficulties: [],
  sprints: [15, 30],
  history: { rounds: [], count: 5 },
  profile: { presses: 0, rate: 0, fingers: [], weak: "", letters: [] },
  tired: false,
});

/** roundAt ends a round at word level 1 or 2 and returns what it changed. */
async function roundAt(from: number, now: PracticeStats, whileSaving = () => {}) {
  app.level = from;
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.endsWith("/results")) whileSaving();
    const saved = { newGoal: 0, toLearn: false, consistency: null, pairs: [], next: [] };
    return new Response(JSON.stringify(url.endsWith("/stats") ? now : saved));
  });
  const source = practiceSource();
  const end = await source.finish(new Round({ mark: () => {}, extras: () => {} }));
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
});
