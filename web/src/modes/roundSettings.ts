// The settings of a Practice round as keys of the board: how common the words are on the top row, the speed goals under
// it, then the length of the round and how many mistakes it allows. Here is what each key shows and sets, and what the
// space bar says of them before a round. RoundSettings.svelte puts them on the board.

import type { PracticeStats } from "../core/api-types";
import { app, HARDNESS } from "../core/state.svelte";
import { keep } from "../core/stored";
import { T } from "../core/texts.svelte";
import type { Space } from "../typing/boardState.svelte";
import { boardFull, type Caps } from "../typing/caps";
import type { CapState } from "../ui/Cap.svelte";
import { ROUND_WORDS } from "./letters";
import { changeText } from "./look";
import { limitOf, measured, setLevel, setRound, setStep, sprintSeconds, toNext } from "./practice";
import { LATELY, latest, type RoundResult } from "./result";

/** the keys of each setting, as they lie on the board; those between the lengths and the limits stay blank */
const ROWS = { levels: "qwertyuiop", goals: "asdfghjkl;", lengths: "zxcv", rest: "bnm", limits: ",./" };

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
const lately = (s: PracticeStats) => Math.round(latest(s.history.rounds, LATELY, (r) => r.wpm));

/** higher is the step of the goal to go for once every key keeps the pace of this one: the first one above what the
 * typist does lately. */
function higher(): number | undefined {
  const s = app.practice;
  if (!s || !boardFull() || s.step + 1 >= s.goals.length) return undefined;
  const above = s.goals.findIndex((wpm, step) => step > s.step && wpm > lately(s));
  return above < 0 ? s.goals.length - 1 : above;
}

/** a value on a key: filled where the typist has it already, else as a closed key is */
const value = (label: string, has: boolean, picked: boolean, rest: Omit<CapState, "label" | "picked">): CapState => ({
  label,
  fill: has || picked ? 1 : 0,
  closed: !has && !picked,
  picked,
  ...rest,
});

function levels(s: PracticeStats): CapState[] {
  const next = toNext();
  return s.wordLevels.map((n, i) => {
    const words = T.words(n);
    const opens = i === app.level && next; // the level above opens by itself: how near it is
    return value(words, i < app.level, i + 1 === app.level, {
      caption: i ? undefined : T.level.label,
      ...(opens && { ahead: true, closed: false, fill: opens.passes / opens.up }),
      pick: () => setLevel(i + 1),
      name: `${T.level.label}: ${words}`,
      tip: opens ? `${opens.said}.` : T.level.tip(n),
    });
  });
}

function goals(s: PracticeStats, page: number, turn: (page: number) => void): CapState[] {
  const speed = lately(s);
  const pages = pagesOf(s.goals.length);
  const { from, to } = pages[page] ?? { from: 0, to: 0 };
  // a page of the row is another side of its keys
  const side = page + 1;
  const arrow = (by: 1 | -1): CapState[] =>
    pages[page + by]
      ? [
          {
            side,
            closed: true,
            sign: by > 0 ? ON : BACK,
            name: by > 0 ? T.goal.faster : T.goal.slower,
            pick: () => turn(page + by),
          },
        ]
      : [];
  const row = s.goals.slice(from, to).map((wpm, i) =>
    value(`${wpm}`, speed >= wpm, from + i === s.step, {
      side,
      measure: i ? undefined : T.live.wpm,
      pick: () => setStep(from + i),
      name: `${T.goal.speed}: ${wpm} ${T.live.wpm}`,
      tip: from + i === higher() ? T.goal.full(wpm) : T.goal.tip,
    }),
  );
  return [...arrow(-1), ...row, ...arrow(1)];
}

function lengths(s: PracticeStats): CapState[] {
  return [0, ...s.sprints].map((n) => {
    const label = n ? `${n} ${T.live.seconds}` : `${ROUND_WORDS}`;
    return value(label, false, n === sprintSeconds(), {
      measure: n ? undefined : T.round.unit(ROUND_WORDS),
      pick: () => setRound(n),
      name: `${T.round.label}: ${n ? label : T.round.words(ROUND_WORDS)}`,
      tip: n ? T.round.tip.sprint : T.round.tip.words(s.standing.passAccuracy),
    });
  });
}

/** limits is how many mistakes a round may have: only what the server has a limit for. */
function limits(): CapState[] {
  return HARDNESS.filter((h) => h === "" || limitOf(h)).map((h, i) => {
    const limit = limitOf(h);
    return value(limit ? `${limit - 1}` : "∞", false, h === app.difficulty, {
      caption: i ? undefined : T.mistakes.label,
      pick: () => {
        app.difficulty = h;
        keep("difficulty", h);
      },
      name: `${T.mistakes.label}: ${limit ? limit - 1 : T.mistakes.none}`,
      tip: limit ? T.mistakes.tip.limit(limit) : T.mistakes.tip.none,
    });
  });
}

/** settingCaps is every setting on its keys; `page` is the page of the goals, which `turn` changes. */
export function settingCaps(page: number, turn: (page: number) => void): Caps {
  const s = app.practice;
  if (!s) return {};
  const rows: [string, CapState[]][] = [
    [ROWS.levels, levels(s)],
    [ROWS.goals, goals(s, page, turn)],
    [ROWS.lengths, lengths(s)],
    [ROWS.rest, []],
    [ROWS.limits, limits()],
  ];
  return Object.fromEntries(
    rows.flatMap(([keys, caps]) => [...keys].map((k, i) => [k, { side: 1, ...(caps[i] ?? { blank: true }) }])),
  );
}

/** recommended is the key of the goal that is worth going for now, or of the way to the page it is on; "" for none. */
export function recommended(page: number): string {
  const step = higher();
  const { from, to } = pagesOf(app.practice?.goals.length ?? 0)[page] ?? { from: 0, to: 0 };
  return step === undefined || step < from ? "" : (ROWS.goals[Math.min(step, to) - from + Math.min(page, 1)] ?? "");
}

/** inShort is the settings in use in a few words. Where they take two lines (typing/SettingsKey.svelte), none of them is
 * split, and no line begins with a dot. */
function inShort(s: PracticeStats): string {
  const seconds = sprintSeconds();
  const limit = limitOf(app.difficulty);
  return [
    `${T.goal.label} ${s.goal} ${T.live.wpm}`.toLowerCase(),
    T.level.top(T.words(s.wordLevels[app.level - 1] ?? 0)),
    seconds ? `${seconds} ${T.live.seconds}` : T.round.words(ROUND_WORDS),
    ...(limit ? [T.mistakes.allowed(limit - 1)] : []),
  ]
    .map((part) => part.replaceAll(" ", "\u00a0").replace("/", "/\u2060"))
    .join("\u00a0· ");
}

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
    const good = change.kind !== "struck" && change.kind !== "measuring" && !(change.kind === "level" && !change.up);
    return {
      ...bar,
      news: true,
      label: changeText(change),
      fill,
      tone: change.kind === "struck" ? "bad" : good ? "good" : undefined,
    };
  }
  const first = measured();
  if (first) return { ...bar, label: T.result.measuring(first.n, first.of), fill: first.n / first.of };
  const up = landed && higher();
  if (up) return { ...bar, label: T.goal.full(s.goals[up] ?? 0) };
  return { ...bar, label: inShort(s) };
}
