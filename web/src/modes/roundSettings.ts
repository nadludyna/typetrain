// The settings of a Practice round: how common its words are, the speed goal and the length of the round. Here is what
// each setting offers, says and sets, and what the space bar says of them before a round. RoundSettings.svelte shows them.

import type { PracticeStats } from "../core/api-types";
import { app, ROUNDS } from "../core/state.svelte";
import { T } from "../core/texts.svelte";
import type { Space } from "../typing/boardState.svelte";
import { boardFull } from "../typing/caps";
import { changeText, MEASURE } from "./look";
import { measured, roundLength, setLevel, setRound, setStep, toNext } from "./practice";
import { type Change, LATELY, latest, msPerKey, type News, type RoundResult } from "./result";
import { type Length, lengthId } from "./source";

const TUNE = "M3 7h9M20 7h1M3 17h1M12 17h9M12 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 17a4 4 0 1 0 8 0 4 4 0 1 0-8 0";

/** Choice is one value a setting can have. */
export interface Choice {
  /** the number as it is written large */
  label: string;
  /** the value in words, for a screen reader and over its tip */
  name: string;
  /** what the value does */
  tip: string;
  /** worth going for next: how much of the way there is done, 0 to 1 */
  ahead?: number;
  pick: () => void;
}

/** Setting is one row of the settings. */
export interface Setting {
  id: "words" | "goal" | "round";
  title: string;
  /** what it is about, in a few words */
  about: string;
  choices: Choice[];
  /** the index of the choice in use */
  at: number;
  /** stands before the number in use, or after it */
  before?: string;
  unit?: string;
}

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

function words(s: PracticeStats): Setting {
  const next = toNext();
  return {
    id: "words",
    title: T.settings.words,
    about: T.settings.wordsAbout,
    at: app.level - 1,
    before: T.level.top,
    choices: s.wordLevels.map((n, i) => {
      const opens = i === app.level && next; // the level above opens by itself: how near it is
      return {
        label: T.words(n),
        name: T.level.name(T.words(n)),
        tip: opens ? `${opens.said}.` : T.level.tip(n),
        ahead: opens ? opens.passes / opens.up : undefined,
        pick: () => setLevel(i + 1),
      };
    }),
  };
}

function goal(s: PracticeStats): Setting {
  const next = higher();
  return {
    id: "goal",
    title: T.settings.goal,
    about: T.settings.goalAbout,
    at: s.step,
    unit: T.live.wpm,
    choices: s.goals.map((wpm, step) => ({
      label: `${wpm}`,
      name: `${wpm} ${T.live.wpm}`,
      tip: step === next ? T.goal.full(wpm) : goalTip(s, step),
      ahead: step === next ? 0 : undefined,
      pick: () => setStep(step),
    })),
  };
}

/** goalTip says what a goal is for one key; of the goal in use, also when it goes up. The first rounds only measure for it. */
function goalTip(s: PracticeStats, step: number): string {
  const ms = Math.round(msPerKey(s.goals[step] ?? s.goal));
  const after = s.goals[step + 1];
  return step === s.step && after && !measured() ? T.goal.now(ms, after) : T.goal.tip(ms);
}

/** lengths is every length a round can have: in words, then in seconds. */
const lengths = (s: PracticeStats): Length[] => [
  ...ROUNDS.map((n): Length => ({ kind: "words", n })),
  ...s.sprints.map((n): Length => ({ kind: "time", n })),
];

/** unitOf is the unit of a length, in the form its number takes. */
export const unitOf = ({ kind, n }: Length) => (kind === "time" ? T.round.seconds(n) : T.round.unit(n));

function round(s: PracticeStats): Setting & { lengths: Length[] } {
  const all = lengths(s);
  const now = roundLength();
  return {
    id: "round",
    title: T.settings.round,
    about: T.settings.roundAbout,
    at: all.findIndex((length) => lengthId(length) === lengthId(now)),
    unit: unitOf(now),
    lengths: all,
    choices: all.map((length) => ({
      label: `${length.n}`,
      name: `${length.n} ${unitOf(length)}`,
      tip: length.kind === "time" ? T.round.tip.sprint : T.round.tip.words(s.standing.passAccuracy),
      pick: () => setRound(length),
    })),
  };
}

/** settings is every setting, in the order of the rows; null until the stats are here. */
export function settings() {
  const s = app.practice;
  return s && { words: words(s), goal: goal(s), round: round(s) };
}

/** inUse is the settings in use, each in a few words that are not split. */
function inUse(s: PracticeStats): string[] {
  const { kind, n } = roundLength();
  return [
    `${T.goal.label} ${s.goal} ${T.live.wpm}`.toLowerCase(),
    T.level.name(T.words(s.wordLevels[app.level - 1] ?? 0)),
    kind === "time" ? `${n} ${T.live.seconds}` : T.round.words(n),
  ].map((text) => text.replaceAll(" ", "\u00a0").replace("/", "/\u2060"));
}

/** settingsBar is the space bar before a round: the way to the settings, and those in use in short. */
export function settingsBar(pick: () => void): Space | null {
  const s = app.practice;
  if (!s) return null;
  // in a narrow window (SettingsKey) no line of it begins with a dot
  const label = inUse(s).join("\u00a0· ");
  return { label, title: T.nav.settings, sign: TUNE, tip: { text: T.settings.open, keys: "space" }, pick };
}

/** the changes that are good news */
const GOOD: Change["kind"][] = ["goal", "closer"];

/** roundNews is what stands beside the numbers of the last round: what it changed, else how far the first rounds have come
 * in measuring the speed, else that a higher goal is in reach. */
export function roundNews(landed: RoundResult | null): News | null {
  const s = app.practice;
  if (!s) return null;
  const change = landed?.changes[0];
  if (change) return { text: changeText(change), good: GOOD.includes(change.kind) };
  const first = measured();
  if (first) return { text: T.result.measuring(first.n, first.of) };
  const up = landed && higher();
  return up ? { text: T.goal.full(s.goals[up] ?? 0) } : null;
}
