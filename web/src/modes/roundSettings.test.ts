import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Letter, PracticeStats } from "../core/api-types";
import { app } from "../core/state.svelte";
import type { RoundResult } from "./result";
import { goalPage, pagesOf, recommended, settingCaps, settingsBar } from "./roundSettings";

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
    lastStep: 0,
    goals: GOALS,
    wordLevels: [200, 500, 1000, 2000],
    standing: { level: 2, passes: 1, fails: 0, moved: 0, passAccuracy: 96, passesUp: 4, failsDown: 2 },
    pairs: [],
    owned: [],
    difficulties: [
      { name: "expert", mistakes: 3 },
      { name: "master", mistakes: 1 },
    ],
    sprints: [15, 30, 60],
    history: { rounds, count: 5, best: 0, today: 0, since: 0 },
    profile: { presses: 0, rate: 0, fingers: [], weak: "", letters: [] },
    tired: false,
    ...more,
  };
}

beforeEach(() => {
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
  app.level = 2;
  app.kind.practice = "";
  app.difficulty = "";
  set();
});
afterEach(() => {
  app.practice = null;
  app.level = 1;
  vi.unstubAllGlobals();
});

const caps = (page = 0) => Object.entries(settingCaps(page, () => {}));
/** the keys whose state is so */
const keysOf = (is: (c: ReturnType<typeof settingCaps>[string]) => unknown, page = 0) =>
  caps(page)
    .filter(([, c]) => is(c))
    .map(([k]) => k)
    .join("");

describe("pagesOf", () => {
  it("is one page for what fits, and leaves a key for the way to each page beside it", () => {
    expect(pagesOf(0, 10)).toEqual([]);
    expect(pagesOf(10, 10)).toEqual([{ from: 0, to: 10 }]);
    expect(pagesOf(11, 10)).toEqual([
      { from: 0, to: 9 },
      { from: 9, to: 11 },
    ]);
    expect(pagesOf(25, 10)).toEqual([
      { from: 0, to: 9 },
      { from: 9, to: 17 },
      { from: 17, to: 25 },
    ]);
  });
});

describe("settingCaps", () => {
  it("has one key pressed in for each setting", () => {
    expect(keysOf((c) => c.picked)).toBe("waz,");
    app.kind.practice = "sprint";
    app.sprint = 60;
    app.difficulty = "master";
    set({ more: { step: 3 } });
    expect(keysOf((c) => c.picked)).toBe("wfv/");
  });

  it("fills what the typist has: the levels under theirs and the goals their last rounds reach", () => {
    set({ wpm: 52 });
    // the level above is on its way: two of its key's sides at once would say nothing
    expect(keysOf((c) => c.fill === 1 && !c.picked)).toBe("qsd");
    expect(keysOf((c) => c.ahead)).toBe("e");
    expect(settingCaps(0, () => {}).e?.fill).toBe(0.25);
  });

  it("puts every goal on one key of its pages, and turns them", () => {
    const labels = [0, 1].flatMap((page) =>
      caps(page)
        .filter(([k, c]) => "asdfghjkl;".includes(k) && c.label)
        .map(([, c]) => Number(c.label)),
    );
    expect(labels).toEqual(GOALS);
    let page = 0;
    const turn = (to: number) => {
      page = to;
    };
    settingCaps(0, turn)[";"]?.pick?.();
    expect(page).toBe(1);
    settingCaps(1, turn).a?.pick?.();
    expect(page).toBe(0);
    set({ more: { step: 9 } });
    expect(goalPage()).toBe(1);
  });

  it("leaves a key blank where the server has nothing for it", () => {
    expect(keysOf((c) => c.blank)).toBe("tyuiopbnm");
    set({ more: { difficulties: [{ name: "expert", mistakes: 3 }], sprints: [15] } });
    expect(keysOf((c) => c.blank)).toBe("tyuiopcvbnm/");
  });
});

describe("recommended", () => {
  it("is the first goal above the last rounds' speed, once every key keeps the pace of the one in use", () => {
    expect(recommended(0)).toBe("d"); // 50, not the 40 that 47 has passed already
    set({ wpm: 49.6 });
    expect(recommended(0)).toBe("f"); // the page shows it as 50
    set({ wpm: 30 });
    expect(recommended(0)).toBe("s");
    set({ pace: 25 });
    expect(recommended(0)).toBe("");
  });

  it("is on the page it is on, and on the other one the way there", () => {
    set({ pace: 130, more: { step: 8, goal: 110 } });
    expect([recommended(0), recommended(1)]).toEqual([";", "s"]);
    expect(recommended(0)).toBe(keysOf((c) => c.sign));
  });

  it("is the last goal for a typist faster than all of them, and none above it", () => {
    set({ wpm: 230, pace: 230 });
    expect(settingCaps(1, () => {})[recommended(1)]?.label).toBe("200");
    set({ wpm: 230, pace: 230, more: { step: 17, goal: 200 } });
    expect([recommended(0), recommended(1)]).toEqual(["", ""]);
  });
});

describe("settingsBar", () => {
  const landed = (changes: RoundResult["changes"]) => ({ changes }) as RoundResult;
  const said = (r: RoundResult | null = null) => {
    const bar = settingsBar(r, () => {});
    return bar && [bar.label.replace(/[\u00a0\u2060]/g, (c) => (c === "\u00a0" ? " " : "")), bar.fill, bar.tone];
  };

  it("names the settings in use, and a mistake limit only where there is one", () => {
    expect(said()).toEqual(["goal 30 wpm · top 500 · 30 words", undefined, undefined]);
    app.kind.practice = "sprint";
    app.sprint = 30;
    app.difficulty = "expert";
    expect(said()?.[0]).toBe("goal 30 wpm · top 500 · 30 s · ≤2 mistakes");
  });

  it("says first what a round changed: good news in the accent, the limit in red", () => {
    expect(said(landed([{ kind: "goal", from: 30, to: 40 }]))).toEqual(["goal 30 → 40", undefined, "good"]);
    expect(said(landed([{ kind: "goal", to: 50 }]))).toEqual(["your goal: 50 wpm", undefined, "good"]);
    expect(said(landed([{ kind: "struck" }]))).toEqual(["Oops, mistake limit. One more go?", undefined, "bad"]);
    expect(said(landed([{ kind: "level", up: false, words: 200 }]))?.[2]).toBeUndefined();
    expect(said(landed([{ kind: "closer", left: 1, of: 4, words: 1000 }]))?.slice(1)).toEqual([0.75, "good"]);
  });

  it("offers the next goal after a round that changed nothing, and counts the rounds that measure the speed", () => {
    expect(said(landed([]))?.[0]).toBe("Your letters reach the goal. Go for 50 wpm?");
    set({ pace: 25 });
    expect(said(landed([]))?.[0]).toBe("goal 30 wpm · top 500 · 30 words");
    set({ more: { history: { rounds: [], count: 0, best: 0, today: 0, since: 0 } } });
    expect(said()).toEqual(["measuring your speed: 0 of 3 rounds", 0, undefined]);
  });

  it("is not there before the stats are", () => {
    app.practice = null;
    expect(said()).toBeNull();
  });
});
