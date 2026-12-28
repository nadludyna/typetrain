import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Letter, PracticeStats } from "../core/api-types";
import { app } from "../core/state.svelte";
import type { RoundResult } from "./result";
import { roundNews, type Setting, settings, settingsBar } from "./roundSettings";

const GOALS = Array.from({ length: 18 }, (_, i) => 30 + i * 10);

/** set puts Practice's stats on the page: rounds at `wpm`, every key as fast as a typist of `pace` wpm. */
function set({ wpm = 47, pace = 47, more = {} }: { wpm?: number; pace?: number; more?: Partial<PracticeStats> } = {}) {
  const letters = [..."abcdefghijklmnopqrstuvwxyz"].map((char) => ({ char, avgMs: 12000 / pace }) as Letter);
  const rounds = Array.from({ length: 5 }, () => ({
    wpm,
    accuracy: 100,
    mode: "practice",
    length: "",
    chars: 0,
    finishedAt: "",
  }));
  app.practice = {
    letters,
    goal: 30,
    calibrate: 3,
    step: 0,
    goals: GOALS,
    wordLevels: [200, 500, 1000, 2000],
    absent: ["qxz", "", "", ""],
    standing: { level: 2, passes: 1, fails: 0, moved: 0, passAccuracy: 96, passesUp: 4 },
    newWords: [],
    owned: [],
    difficulties: [],
    sprints: [15, 30, 60],
    history: { rounds, count: 5, best: 0, today: 0, since: 0 },
    tired: false,
    ...more,
  };
}

beforeEach(() => {
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
  app.level = 2;
  app.kind = "";
  app.words = 30;
  set();
});
afterEach(() => {
  app.practice = null;
  app.level = 1;
  vi.unstubAllGlobals();
});

/** row is a setting as the page has it. */
function row(id: Setting["id"]): Setting {
  const all = settings();
  if (!all) throw new Error("no settings");
  return all[id];
}
const inUse = (id: Setting["id"]) => row(id).choices[row(id).at]?.name;

describe("settings", () => {
  it("has a row for each setting, with every value there is and the one in use", () => {
    expect((["words", "goal", "round"] as const).map((id) => row(id).choices.map((c) => c.label))).toEqual([
      ["200", "500", "1k", "2k"],
      GOALS.map(String),
      ["15", "30", "60", "15", "30", "60"],
    ]);
    expect([inUse("words"), inUse("goal"), inUse("round")]).toEqual(["top 500 words", "30 wpm", "30 words"]);
    app.kind = "sprint";
    app.sprint = 60;
    set({ more: { step: 3 } });
    expect([inUse("words"), inUse("goal"), inUse("round")]).toEqual(["top 500 words", "60 wpm", "60 seconds"]);
  });

  it("puts a value in use", () => {
    row("words").choices[2]?.pick();
    row("round").choices[2]?.pick();
    expect([inUse("words"), inUse("round")]).toEqual(["top 1k words", "60 words"]);
    row("round").choices[3]?.pick();
    expect(inUse("round")).toBe("15 seconds");
  });

  it("says what a goal is for one key, and when the one in use goes up", () => {
    const [first, second] = row("goal").choices;
    expect(first?.tip).toBe(
      "400 ms a press. The goal goes up to 40 wpm by itself, once your letters keep this pace and your last rounds reach 40.",
    );
    expect(second?.tip).toMatch(/^300 ms a press\. /);
  });

  it("shows the way to the next level as far as it is gone", () => {
    expect(row("words").choices.map((c) => c.ahead)).toEqual([undefined, undefined, 0.25, undefined]);
  });

  it("is not there before the stats are", () => {
    app.practice = null;
    expect(settings()).toBeNull();
  });
});

describe("the goal to go for next", () => {
  /** the goal with the dashed edge */
  const next = () => row("goal").choices.find((c) => c.ahead !== undefined)?.label;

  it("is the first goal above the last rounds' speed, once every key keeps the pace of the one in use", () => {
    expect(next()).toBe("50"); // not the 40 that 47 has passed already
    set({ wpm: 49.6 });
    expect(next()).toBe("50"); // not reached yet, and the page shows 49
    set({ wpm: 50 });
    expect(next()).toBe("60");
    set({ wpm: 30 });
    expect(next()).toBe("40");
    set({ pace: 25 });
    expect(next()).toBeUndefined();
  });

  it("is the last goal for a typist faster than all of them, and none above it", () => {
    set({ wpm: 230, pace: 230 });
    expect(next()).toBe("200");
    set({ wpm: 230, pace: 230, more: { step: 17, goal: 200 } });
    expect(next()).toBeUndefined();
  });
});

describe("settingsBar", () => {
  const said = () => settingsBar(() => {})?.label.replace(/[\u00a0\u2060]/g, (c) => (c === "\u00a0" ? " " : ""));

  it("names the settings in use", () => {
    expect(said()).toBe("goal 30 wpm · top 500 words · 30 words");
    app.kind = "sprint";
    app.sprint = 30;
    expect(said()).toBe("goal 30 wpm · top 500 words · 30 s");
    app.kind = "";
    app.words = 60;
    expect(said()).toBe("goal 30 wpm · top 500 words · 60 words");
  });

  it("is not there before the stats are", () => {
    app.practice = null;
    expect(settingsBar(() => {})).toBeNull();
  });
});

describe("roundNews", () => {
  const landed = (changes: RoundResult["changes"]) => ({ changes }) as RoundResult;
  const said = (r: RoundResult | null = null) => {
    const news = roundNews(r);
    return news && [news.text, news.good];
  };

  it("says first what a round changed: good news in the accent", () => {
    expect(said(landed([{ kind: "goal", from: 30, to: 40 }]))).toEqual(["goal 30 → 40", true]);
    expect(said(landed([{ kind: "goal", to: 50 }]))).toEqual(["your goal: 50 wpm", true]);
    expect(said(landed([{ kind: "back", words: 200 }]))?.[1]).toBe(false);
    expect(said(landed([{ kind: "inaccurate", need: 96, words: 1000 }]))?.[1]).toBe(false);
    expect(said(landed([{ kind: "over", left: 4, words: 1000 }]))?.[1]).toBe(false);
    expect(said(landed([{ kind: "closer", left: 1, of: 4, words: 1000 }]))?.[1]).toBe(true);
  });

  it("offers the next goal after a round that changed nothing, and counts the rounds that measure the speed", () => {
    expect(said(landed([]))?.[0]).toBe("Your letters reach the goal. Go for 50 wpm?");
    set({ pace: 25 });
    expect(said(landed([]))).toBeNull();
    set({ more: { history: { rounds: [], count: 0, best: 0, today: 0, since: 0 } } });
    expect(said()).toEqual(["measuring your speed: 0 of 3 rounds", undefined]);
  });

  it("is not there before the stats are", () => {
    app.practice = null;
    expect(said()).toBeNull();
  });
});
