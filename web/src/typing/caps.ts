// What the keys show in each mode. A key's line is run to its end when its letter has reached the target of the mode:
// the mastery mark in Learn, the pace of the speed goal in Practice. The targets do not move while the user types, so a
// line only grows as the user gets better.

import type { LearnStats } from "../core/api-types";
import { app } from "../core/state.svelte";
import { T } from "../core/texts.svelte";
import {
  type About,
  aboutName,
  learnLetter,
  paceMark,
  pairText,
  practiceLetter,
  type SlowPair,
  turnOf,
} from "../modes/about";
import { learnNote, learnTarget, liveLevel, pressed } from "../modes/learn";
import { speedGoal } from "../modes/practice";
import { type RoundResult, signed } from "../modes/result";
import type { CapState } from "../ui/Cap.svelte";

export type Caps = Record<string, CapState>;

/** A key this many times slower than the goal has only left. */
const SLOWEST = 2;
/** The board counts as full only when at least this many letters were timed. */
const FULL_FROM = 20;

/** A scale maps a value to how much of the line is behind, evenly between its points; the last point is the target, and
 * only a key at its target is at the end. One just short of it is seen to be short: the key's corner hides the last tenth
 * of the line. A key that was typed has always left: it must not look untouched. */
type Scale = readonly (readonly [value: number, way: number])[];
const LEFT = 0.12;
const NEAR = 0.82;
/** how near the pace of the goal is: 0 at SLOWEST times slower, 1 at the goal */
const PACE: Scale = [
  [0, LEFT],
  [1, NEAR],
];
/** The mastery of a letter in percent. The line is about as long as the number says; accuracy starts high, so from
 * fillFrom on it grows faster. */
const mastery = (s: Pick<LearnStats, "fillFrom" | "mastery">): Scale => [
  [0, LEFT],
  [s.fillFrom, 0.65],
  [s.mastery, NEAR],
];

function wayAt(value: number, scale: Scale): number {
  const at = Math.max(0, value);
  const i = scale.findIndex(([v]) => v > at);
  const [[from, low] = [0, 0], [to, high] = [0, 0]] = scale.slice(i - 1, i + 1);
  return i < 0 ? 1 : low + ((at - from) / (to - from)) * (high - low);
}

/** learnWay is how much of its line a letter of this level has in Learn. */
export const learnWay = (level: number): number => (app.learn ? wayAt(level, mastery(app.learn)) : 0);

/** looks is everything a key shows, as text to compare; the action is left out. */
const looks = (cap: CapState) => JSON.stringify({ ...cap, pick: !!cap.pick });

/** unchanged takes the keys of `before` that show the same as in `now`, so a key press updates only the keys it
 * changes. The actions are not compared: use it only between two states of one screen. */
export function unchanged(before: Caps, now: Caps): Caps {
  const out: Caps = {};
  for (const [key, cap] of Object.entries(now)) {
    const old = before[key];
    out[key] = old && looks(old) === looks(cap) ? old : cap;
  }
  return out;
}

/** learnCaps shows the level of every open letter, the letter in progress and the one that opens next; the other locked
 * letters only say when their turn comes. The letter in progress changes while the user types; the others change at the
 * end of the round. `landed` is the round just finished: its changes show on the keys, and a key it brought to the
 * target lights. `explained`: the screen explains the key pointed at itself (explain, below), so the keys have no
 * tips. `started`: a round is being typed, and no letter can be picked: a pick starts a new
 * round, so a stray click would lose this one. */
export function learnCaps(landed: RoundResult | null = null, explained = false, started = false): Caps {
  const s = app.learn;
  const target = learnTarget();
  if (!s || !target) return {};
  const out: Caps = {};
  s.letters.forEach((l) => {
    const known = explained ? learnLetter(l.char, landed) : null;
    if (!l.open) {
      const turn = turnOf(l);
      const opens = T.letter.opens(turn);
      out[l.char] = {
        fill: 0,
        ahead: turn === 1,
        caption: turn === 1 && !explained ? T.letter.ahead : undefined,
        closed: turn > 1,
        tip: known ? undefined : opens,
        name: known ? aboutName(known) : `${l.char.toUpperCase()}. ${opens}.`,
      };
      return;
    }
    const work = l === target.letter;
    const level = work ? liveLevel(l) : Math.floor(l.level);
    const d = landed?.letters?.find((x) => x.char === l.char)?.d;
    // not for the first level of a letter: it is on the key already
    const gain = d && d !== Math.floor(l.level) ? `${signed(d)}%` : undefined;
    const picked = l.char === app.learnPick;
    const typed = work ? pressed(l) : l.count > 0;
    const note = typed || work ? learnNote(l, level) : "";
    out[l.char] = {
      fill: typed ? learnWay(level) : 0,
      num: typed ? `${level}%` : undefined,
      gain,
      filled: !!d && level >= s.mastery && level - d < s.mastery,
      work,
      picked,
      pick: started ? undefined : () => app.pickLetter(l.char),
      // the letter in progress is practiced already
      tip: known
        ? undefined
        : [note, started ? "" : picked ? T.letter.unpick : work ? "" : T.letter.pick].filter(Boolean).join(" "),
      name: [
        known ? aboutName(known) : `${l.char.toUpperCase()}. ${note}`.trim(),
        gain ? `${T.result.now}: ${gain}.` : "",
      ]
        .filter(Boolean)
        .join(" "),
    };
  });
  return out;
}

/** openCaps shows the lines of the open letters only: a card between two rounds has no letter in progress and
 * nothing to click on the board. */
export function openCaps(): Caps {
  const out: Caps = {};
  for (const [key, { fill, ahead, closed }] of Object.entries(learnCaps())) if (!ahead && !closed) out[key] = { fill };
  return out;
}

/** quietCaps is the same for Practice: how far each letter is on its way to the goal. */
export function quietCaps(): Caps {
  return Object.fromEntries(Object.entries(practiceCaps()).map(([key, { fill, closed }]) => [key, { fill, closed }]));
}

/** boardFull tells whether every timed key keeps the pace of the goal. */
export function boardFull(): boolean {
  const mark = paceMark();
  const timed = (app.practice?.letters ?? []).filter((l) => l.avgMs > 0);
  return mark > 0 && timed.length >= FULL_FROM && timed.every((l) => l.avgMs <= mark);
}

/** practiceCaps shows how close every letter is to the pace of the goal. After a round (`landed`), the keys of its slow
 * pairs name them in their tip. `explained` as in learnCaps. */
export function practiceCaps(landed: RoundResult | null = null, explained = false): Caps {
  const mark = paceMark();
  const absent = app.practice?.absent[app.level - 1] ?? "";
  const words = app.practice?.wordLevels[app.level - 1] ?? 0;
  return Object.fromEntries(
    (app.practice?.letters ?? []).map((l) => {
      const ms = Math.round(l.avgMs);
      // a letter that no word of the level has never comes up: its key is not in play
      const closed = !l.count && absent.includes(l.char);
      const cap: CapState = {
        closed,
        fill: ms && mark ? wayAt((SLOWEST - ms / mark) / (SLOWEST - 1), PACE) : ms || l.count ? LEFT : 0,
        num: ms ? `${ms}` : undefined,
        unit: T.live.ms,
      };
      const known = explained ? practiceLetter(l.char, landed) : null;
      if (known) cap.name = aboutName(known);
      else {
        const pairs = (landed?.pairs ?? []).filter((p) => p.pair.includes(l.char));
        cap.tip = [
          closed ? T.letter.absent(l.char, words) : ms ? T.letter.pace(l.char, ms) : T.letter.untimed(l.char),
          ...(mark && !closed ? [T.letter.paceGoal(mark, speedGoal() ?? 0)] : []),
          ...pairs.map(({ pair, now, misses }) =>
            misses ? `${pair}: ${T.letter.missed(now)}.` : `${pair}: ${Math.round(now)} ${T.live.ms}.`,
          ),
        ].join(" ");
        cap.name = cap.tip;
      }
      return [l.char, cap];
    }),
  );
}

type Marks = Record<string, Pick<CapState, "slips" | "pair">>;

/** a key that also shows how often it was hit has room for the letters of one pair only */
const chip = (p: SlowPair, short: boolean) => ({ text: short ? p.pair : pairText(p), next: p.next });
/** two pairs on one key: their letters only, there is no room for two numbers */
const both = (a: { text: string; next: boolean }, p: SlowPair) => ({
  text: `${a.text.split(" ")[0]} ${p.pair}`,
  next: a.next || p.next,
});

/** pairMarks puts each pair on a key: on the other key of a pair of `of`, the letter pointed at; with no letter
 * pointed at on the second key, where the time is lost, or on the first if the second has a pair already. */
function pairMarks(pairs: SlowPair[], slips: About["slips"], of = ""): Marks {
  const out: Marks = Object.fromEntries(slips.map((s) => [s.key, { slips: s.n }]));
  // a doubled letter has one key only, so it takes it first
  const order = [...pairs].sort((a, b) => Number(a.pair[0] !== a.pair[1]) - Number(b.pair[0] !== b.pair[1]));
  for (const p of order) {
    const [a = "", b = ""] = p.pair;
    const free = [b, a].find((k) => !out[k]?.pair) ?? b;
    const key = of ? (a === of ? b : a) : free;
    const { pair: had, slips: hit } = out[key] ?? {};
    // the first is the one the line above the board names
    if (!had || !hit) out[key] = { ...out[key], pair: had ? both(had, p) : chip(p, !!hit) };
  }
  return out;
}

/** a key's change after a round stands beside how often it was hit while the two are short, as 4× and +2% */
const BESIDE = 5;
const fits = (gain: string | undefined, slips = 0) => !slips || `${slips}×${gain ?? ""}`.length <= BESIDE;

/** explain adds the marks of one letter to the other keys: how often each was hit instead of it, and its slow pairs.
 * With no letter pointed at, the marks are those of the letter in progress in Learn and all pairs of the next round
 * in Practice. `only` is the keys these marks are about, for the board to dim the rest; "" with no marks to single out. */
export function explain(caps: Caps, letter: About | null, rest: { slips: About["slips"]; pairs: SlowPair[] }) {
  const { slips, pairs } = letter ?? rest;
  const marks = pairMarks(pairs, slips, letter?.char);
  const out = { ...caps };
  for (const [key, mark] of Object.entries(marks)) {
    out[key] = { fill: 0, closed: !caps[key], ...caps[key], ...mark };
    if (!fits(caps[key]?.gain, mark.slips)) out[key].gain = undefined;
  }
  const work = letter?.ahead === 1 ? (learnTarget()?.letter.char ?? "") : "";
  const others = [work, ...Object.keys(marks)].join("");
  return { caps: out, only: letter && others ? letter.char + others : "" };
}

/** fullCaps opens these keys, their lines at the end or as far as `fill`, and leaves the rest locked. */
export const fullCaps = (keys: Iterable<string>, fill = 1): Caps =>
  Object.fromEntries([...keys].map((k) => [k, { fill }]));

/** unlabelled takes the letters off these keys and leaves the keys open. */
export const unlabelled = (caps: Caps, keys: string): Caps =>
  Object.fromEntries(Object.entries(caps).map(([ch, cap]) => [ch, keys.includes(ch) ? { ...cap, label: "" } : cap]));
