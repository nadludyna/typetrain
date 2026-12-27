// The settings of a Practice round as keys of the board: how common the words are on the top row, the speed goals under
// it, then the length of the round, the light of the key to press and how many mistakes the round allows. Here is what
// each key shows and sets, and what the space bar says of them before a round. RoundSettings.svelte puts them on the board.

import type { PracticeStats } from "../core/api-types";
import { app, HARDNESS, ROUNDS } from "../core/state.svelte";
import { keep } from "../core/stored";
import { T } from "../core/texts.svelte";
import type { Space } from "../typing/boardState.svelte";
import { boardFull, type Caps } from "../typing/caps";
import type { CapState } from "../ui/Cap.svelte";
import { HUE } from "../ui/hue";
import { changeText, MEASURE } from "./look";
import { limitOf, measured, roundLength, setLevel, setRound, setStep, toNext } from "./practice";
import { type Change, LATELY, latest, msPerKey, type RoundResult } from "./result";
import { type Length, lengthId } from "./source";

/** the keys of each setting, as they lie on the board; the one between the light and the limits stays blank */
const ROWS = { levels: "qwertyuiop", goals: "asdfghjkl;", lengths: "zxcvb", light: "nm", limits: ",./" };

const TUNE = "M3 7h9M20 7h1M3 17h1M12 17h9M12 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 17a4 4 0 1 0 8 0 4 4 0 1 0-8 0";
const BACK = "M15 6l-6 6 6 6";
const ON = "M9 6l6 6-6 6";

/** pagesOf lays n values on a row of keys. Where they do not fit, the row has pages, with a key to the page before and
 * one to the page after. */
export function pagesOf(n: number, keys = ROWS.goals.length): { from: number; to: number }[] {
  const pages = [];
  for (let from = 0; from < n; ) {
    const room = keys - Math.min(from, 1);
    const to = n - from > room ? from + room - 1 : n;
    pages.push({ from, to });
    from = to;
  }
  return pages;
}

/** goalPage is the page of the row of goals that the goal in use is on. */
export const goalPage = () => {
  const s = app.practice;
  return Math.max(
    0,
    pagesOf(s?.goals.length ?? 0).findIndex((p) => (s?.step ?? 0) < p.to),
  );
};

/** lately is the speed of the last rounds, whole as the page shows it. */
const lately = (s: PracticeStats) => MEASURE.speed.whole(latest(s.history.rounds, LATELY, (r) => r.wpm));

/** higher is the step of the goal to go for once every key keeps the pace of this one: the first one above what the
 * typist does lately. */
function higher(): number | undefined {
  const s = app.practice;
  if (!s || !boardFull() || s.step + 1 >= s.goals.length) return undefined;
  const above = s.goals.findIndex((wpm, step) => step > s.step && wpm > lately(s));
  return above < 0 ? s.goals.length - 1 : above;
}

/** a value on a key: whole in its colour while it is in use. What is worth going for next has a dashed edge (ahead) */
const value = (label: string, picked: boolean, rest: Omit<CapState, "label" | "picked">): CapState => ({
  label,
  closed: !picked && !rest.ahead,
  picked,
  ...rest,
});

function levels(s: PracticeStats): CapState[] {
  const next = toNext();
  return s.wordLevels.map((n, i) => {
    const words = T.words(n);
    const opens = i === app.level && next; // the level above opens by itself: how near it is
    return value(words, i + 1 === app.level, {
      caption: T.level.label,
      ...(opens && { ahead: true, fill: opens.passes / opens.up }),
      pick: () => setLevel(i + 1),
      name: `${T.level.label}: ${words}`,
      tip: opens ? `${opens.said}.` : T.level.tip(n),
    });
  });
}

function goals(s: PracticeStats, page: number, turn: (page: number) => void): CapState[] {
  const pages = pagesOf(s.goals.length);
  const { from, to } = pages[page] ?? { from: 0, to: 0 };
  // the goal to go for next: its own key has the dashed edge, or the key to the page it is on
  const next = higher();
  // a page of the row is another side of its keys
  const side = page + 1;
  const arrow = (by: 1 | -1): CapState[] =>
    pages[page + by]
      ? [
          {
            side,
            ...(by > 0 && next !== undefined && next >= to ? { ahead: true } : { closed: true }),
            sign: by > 0 ? ON : BACK,
            caption: by > 0 ? T.goal.up : T.goal.down,
            name: `${T.goal.speed}: ${by > 0 ? T.goal.up : T.goal.down}`,
            pick: () => turn(page + by),
          },
        ]
      : [];
  const row = s.goals.slice(from, to).map((wpm, i) =>
    value(`${wpm}`, from + i === s.step, {
      side,
      ...(from + i === s.step ? { caption: T.goal.label } : { measure: T.live.wpm }), // the goal in use, and the speeds it could be
      ahead: from + i === next,
      pick: () => setStep(from + i),
      name: `${T.goal.speed}: ${wpm} ${T.live.wpm}`,
      tip: from + i === next ? T.goal.full(wpm) : goalTip(s, from + i),
    }),
  );
  return [...arrow(-1), ...row, ...arrow(1)];
}

/** goalTip says what a goal is for one key; of the goal in use, also when it goes up. The first rounds only measure for it. */
function goalTip(s: PracticeStats, step: number): string {
  const ms = Math.round(msPerKey(s.goals[step] ?? s.goal));
  const after = s.goals[step + 1];
  return step === s.step && after && !measured() ? T.goal.now(ms, after) : T.goal.tip(ms);
}

/** lengthText is a length in words, or in seconds. */
const lengthText = ({ kind, n }: Length) => (kind === "time" ? `${n} ${T.live.seconds}` : T.round.words(n));

function lengths(s: PracticeStats): CapState[] {
  const now = lengthId(roundLength());
  const all: Length[] = [
    ...ROUNDS.map((n): Length => ({ kind: "words", n })),
    ...s.sprints.map((n): Length => ({ kind: "time", n })),
  ];
  return all.map((length) => {
    const { kind, n } = length;
    const sprint = kind === "time";
    const measure = sprint ? T.round.seconds(n) : T.round.unit(n);
    return value(`${n}`, lengthId(length) === now, {
      measure,
      pick: () => setRound(length),
      name: `${T.round.label}: ${n} ${measure}`,
      tip: sprint ? T.round.tip.sprint : T.round.tip.words(s.standing.passAccuracy),
    });
  });
}

/** light is the one setting that is on or off: whether the key to press is lit. */
function light(): CapState {
  const label = app.light ? T.light.on : T.light.off;
  return value("", app.light, {
    caption: T.light.label,
    lamp: app.light,
    pick: () => {
      app.light = !app.light;
      keep("light", app.light);
    },
    name: `${T.light.label}: ${label}`,
    tip: app.light ? T.light.tip : T.light.tipOff,
  });
}

/** limits is how many mistakes a round may have: only what the server has a limit for. */
function limits(): CapState[] {
  return HARDNESS.filter((h) => h === "" || limitOf(h)).map((h) => {
    const limit = limitOf(h);
    const allowed = limit > 1 ? `≤${limit - 1}` : "0";
    return value(limit ? allowed : "∞", h === app.difficulty, {
      caption: T.mistakes.label, // on every key: a number alone does not say what it is about
      pick: () => {
        app.difficulty = h;
        keep("difficulty", h);
      },
      name: `${T.mistakes.label}: ${limit ? allowed : T.mistakes.none}`,
      tip: limit ? T.mistakes.tip.limit(limit - 1) : T.mistakes.tip.none,
    });
  });
}

/** settingCaps is every setting on its keys; `page` is the page of the goals, which `turn` changes. */
export function settingCaps(page: number, turn: (page: number) => void): Caps {
  const s = app.practice;
  if (!s) return {};
  const rows: [keyof typeof ROWS, CapState[]][] = [
    ["levels", levels(s)],
    ["goals", goals(s, page, turn)],
    ["lengths", lengths(s)],
    ["light", [light()]],
    ["limits", limits()],
  ];
  return Object.fromEntries(
    rows.flatMap(([row, caps]) =>
      [...ROWS[row]].map((k, i) => [k, { side: 1, hue: HUE[row], ...(caps[i] ?? { blank: true }) }]),
    ),
  );
}

/** inUse is the settings in use, each in a few words that are not split. */
function inUse(s: PracticeStats): { text: string; hue: string }[] {
  const limit = limitOf(app.difficulty);
  const said = (text: string, row: keyof typeof ROWS) => ({
    text: text.replaceAll(" ", "\u00a0").replace("/", "/\u2060"),
    hue: HUE[row],
  });
  return [
    said(`${T.goal.label} ${s.goal} ${T.live.wpm}`.toLowerCase(), "goals"),
    said(T.level.top(T.words(s.wordLevels[app.level - 1] ?? 0)), "levels"),
    said(lengthText(roundLength()), "lengths"),
    ...(limit ? [said(T.mistakes.allowed(limit - 1), "limits")] : []),
  ];
}

/** the changes that are good news */
const GOOD: Change["kind"][] = ["goal", "closer", "passed"];

/** settingsBar is the space bar before a round: what the last round changed, else that the first rounds measure the speed,
 * else the settings in short. It opens them. */
export function settingsBar(landed: RoundResult | null, pick: () => void): Space | null {
  const s = app.practice;
  if (!s) return null;
  const bar = { sign: TUNE, tip: { text: T.settings.open, keys: "space" }, pick };
  const change = landed?.changes[0];
  if (change) {
    const fill =
      change.kind === "measuring"
        ? change.n / change.of
        : change.kind === "closer"
          ? 1 - change.left / change.of
          : undefined;
    const good = GOOD.includes(change.kind);
    return {
      ...bar,
      news: true,
      label: changeText(change),
      fill,
      cars: change.kind === "measuring" || change.kind === "closer" ? change.of : undefined,
      tone: change.kind === "struck" ? "bad" : good ? "good" : undefined,
    };
  }
  const first = measured();
  if (first) return { ...bar, label: T.result.measuring(first.n, first.of), fill: first.n / first.of, cars: first.of };
  const up = landed && higher();
  if (up) return { ...bar, label: T.goal.full(s.goals[up] ?? 0) };
  // the keys picked on the other side, small, as they lie there; in one line of words where there is no bar (SettingsKey),
  // of which none begins with a dot
  const chips = inUse(s);
  return { ...bar, label: chips.map((c) => c.text).join("\u00a0· "), chips };
}
