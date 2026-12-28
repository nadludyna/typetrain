import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Letter, PracticeStats } from "../core/api-types";
import { app } from "../core/state.svelte";
import type { RoundResult } from "./result";
import { goalPage, pagesOf, roundNews, settingCaps, settingsBar } from "./roundSettings";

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
    difficulties: [
      { name: "expert", mistakes: 3 },
      { name: "master", mistakes: 1 },
    ],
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
    expect(keysOf((c) => c.picked)).toBe("waxn,");
    app.kind = "sprint";
    app.sprint = 60;
    app.difficulty = "master";
    set({ more: { step: 3 } });
    expect(keysOf((c) => c.picked)).toBe("wfbn/");
  });

  it("captions the first key of a group and every length, and gives one number of mistakes on the key and in its tip", () => {
    expect(keysOf((c) => !!(c.caption || c.measure))).toBe("qa;zxcvbn,");
    const tips = [..."./"].map((k) => settingCaps(0, () => {})[k]);
    expect(tips.map((c) => [c?.label, c?.tip])).toEqual([
      ["≤2", "2 mistakes are fine, the next one ends the round."],
      ["0", "The first mistake ends the round."],
    ]);
  });

  it("switches the light of the key to press, and says which way", () => {
    const light = () => settingCaps(0, () => {}).n;
    expect(light()).toMatchObject({ picked: true, name: "Key light: on" });
    light()?.pick?.();
    expect(light()).toMatchObject({ picked: false, name: "Key light: off" });
    light()?.pick?.();
  });

  it("says what a goal is for one key, and when the one in use goes up", () => {
    const { a, s } = settingCaps(0, () => {});
    expect(a?.tip).toBe(
      "400 ms a press. The goal goes up to 40 wpm by itself, once your letters keep this pace and your last rounds reach 40.",
    );
    expect(s?.tip).toMatch(/^300 ms a press\. /);
  });

  it("shows the way to the next level as far as it is gone", () => {
    set({ pace: 25 }); // no goal to go for yet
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
    expect(keysOf((c) => c.blank)).toBe("tyuiopm");
    set({ more: { difficulties: [{ name: "expert", mistakes: 3 }], sprints: [15] } });
    expect(keysOf((c) => c.blank)).toBe("tyuiopvbm/");
  });
});

describe("the goal to go for next", () => {
  /** the key with the dashed edge on the row of goals */
  const next = (page = 0) => keysOf((c) => c.ahead, page).replace("e", "");

  it("is the first goal above the last rounds' speed, once every key keeps the pace of the one in use", () => {
    expect(next()).toBe("d"); // 50, not the 40 that 47 has passed already
    set({ wpm: 49.6 });
    expect(next()).toBe("d"); // not reached yet, and the page shows 49
    set({ wpm: 50 });
    expect(next()).toBe("f");
    set({ wpm: 30 });
    expect(next()).toBe("s");
    set({ pace: 25 });
    expect(next()).toBe("");
  });

  it("is on the page it is on, and on the other one the way there", () => {
    set({ pace: 130, more: { step: 8, goal: 110 } });
    expect([next(0), next(1)]).toEqual([";", "s"]);
    expect(next(0)).toBe(keysOf((c) => c.sign));
  });

  it("is the last goal for a typist faster than all of them, and none above it", () => {
    set({ wpm: 230, pace: 230 });
    expect(settingCaps(1, () => {})[next(1)]?.label).toBe("200");
    set({ wpm: 230, pace: 230, more: { step: 17, goal: 200 } });
    expect([next(0), next(1)]).toEqual(["", ""]);
  });
});

describe("settingsBar", () => {
  const said = () => settingsBar(() => {})?.label.replace(/[\u00a0\u2060]/g, (c) => (c === "\u00a0" ? " " : ""));

  it("names the settings in use, and a mistake limit only where there is one", () => {
    expect(said()).toBe("goal 30 wpm · top 500 words · 30 words");
    app.kind = "sprint";
    app.sprint = 30;
    app.difficulty = "expert";
    expect(said()).toBe("goal 30 wpm · top 500 words · 30 s · ≤2 mistakes");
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
    return news && [news.text, news.tone];
  };

  it("says first what a round changed: good news in the accent, the limit in red", () => {
    expect(said(landed([{ kind: "goal", from: 30, to: 40 }]))).toEqual(["goal 30 → 40", "good"]);
    expect(said(landed([{ kind: "goal", to: 50 }]))).toEqual(["your goal: 50 wpm", "good"]);
    expect(said(landed([{ kind: "struck", typed: "e", want: "n", word: "never" }]))).toEqual([
      "Mistake limit: e for n in never",
      "bad",
    ]);
    expect(said(landed([{ kind: "back", words: 200 }]))?.[1]).toBeUndefined();
    expect(said(landed([{ kind: "inaccurate", need: 96, words: 1000 }]))?.[1]).toBeUndefined();
    expect(said(landed([{ kind: "over", left: 4, words: 1000 }]))?.[1]).toBeUndefined();
    expect(said(landed([{ kind: "closer", left: 1, of: 4, words: 1000 }]))?.[1]).toBe("good");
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
