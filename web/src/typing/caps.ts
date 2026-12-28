// What the keys show in each mode. A key's line is run to its end when its letter has reached the target of the mode:
// the mastery mark in Learn, the pace of the speed goal in Practice. The targets do not move while the user types, so a
// line only grows as the user gets better.

import type { LearnStats } from "../core/api-types";
import { app } from "../core/state.svelte";
import { T } from "../core/texts.svelte";
import { learnTarget, liveLevel, pressed, slipsOf, turnOf } from "../modes/learn";
import { paceMark } from "../modes/practice";
import type { RoundResult } from "../modes/result";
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
const learnWay = (level: number): number => (app.learn ? wayAt(level, mastery(app.learn)) : 0);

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

/** learnCaps shows the level of every open letter, the letter in progress and, with a dashed edge, the one that opens next;
 * the rest are locked. The letter in progress changes while the user types; the others change when the
 * round is saved. `landed` is the round just saved: the letter that it opened comes onto its key, and the one that opened
 * it lights. `started`: a round is being typed, and no letter can be picked: a pick starts a new round, so a stray click
 * would lose this one. */
export function learnCaps(landed: RoundResult | null = null, started = false): Caps {
  const s = app.learn;
  const target = learnTarget();
  if (!s || !target) return {};
  const out: Caps = {};
  s.letters.forEach((l) => {
    if (!l.open) {
      const ahead = turnOf(l) === 1;
      out[l.char] = { fill: 0, ahead, closed: !ahead, name: l.char.toUpperCase() };
      return;
    }
    const work = l === target;
    const level = work ? liveLevel(l) : Math.floor(l.level);
    const picked = l.char === app.learnPick;
    const typed = work ? pressed(l) : l.count > 0;
    const num = typed ? `${level}%` : undefined;
    const slips = slipsOf(l.char);
    out[l.char] = {
      fill: typed ? learnWay(level) : 0,
      num,
      filled: landed?.opened?.by === l.char,
      arrived: landed?.opened?.letter === l.char,
      work,
      picked,
      pick: started ? undefined : () => app.pickLetter(l.char),
      tip: slips || undefined,
      name: named(l.char, num, slips),
    };
  });
  return out;
}

/** named is a key in words, for a screen reader: its letter, its number and its tip. */
const named = (char: string, num?: string, tip?: string) => [char.toUpperCase(), num, tip].filter(Boolean).join(". ");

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
 * pairs name them in their tip. */
export function practiceCaps(landed: RoundResult | null = null): Caps {
  const mark = paceMark();
  const absent = app.practice?.absent[app.level - 1] ?? "";
  return Object.fromEntries(
    (app.practice?.letters ?? []).map((l) => {
      const ms = Math.round(l.avgMs);
      // a letter that no word of the level has never comes up: its key is not in play
      const closed = !l.count && absent.includes(l.char);
      const pairs = (landed?.pairs ?? []).filter((p) => p.pair.includes(l.char));
      const tip = [
        ...pairs.map(({ pair, now, misses }) =>
          misses ? `${pair}: ${T.letter.missed(now)}.` : `${pair}: ${Math.round(now)} ${T.live.ms}.`,
        ),
        ...(slipsOf(l.char) ? [slipsOf(l.char)] : []),
      ].join(" ");
      const cap: CapState = {
        closed,
        fill: ms && mark ? wayAt((SLOWEST - ms / mark) / (SLOWEST - 1), PACE) : ms || l.count ? LEFT : 0,
        num: ms ? `${ms}` : undefined,
        unit: T.live.ms,
        tip: tip || undefined,
        name: named(l.char, ms ? `${ms} ${T.live.ms}` : undefined, tip),
      };
      return [l.char, cap];
    }),
  );
}

/** fullCaps opens these keys, their lines at the end or as far as `fill`, and leaves the rest locked. */
export const fullCaps = (keys: Iterable<string>, fill = 1): Caps =>
  Object.fromEntries([...keys].map((k) => [k, { fill }]));

/** unlabelled takes the letters off these keys and leaves the keys open. */
export const unlabelled = (caps: Caps, keys: string): Caps =>
  Object.fromEntries(Object.entries(caps).map(([ch, cap]) => [ch, keys.includes(ch) ? { ...cap, label: "" } : cap]));
