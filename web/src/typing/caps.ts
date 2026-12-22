// What the keys show in each mode. A key is full when its letter has reached the target of the mode: the mastery mark
// in Learn, the pace of the speed goal in Practice. The targets do not move while the user types, so a key only fills
// as the user gets better.

import type { Letter } from "../core/api-types";
import { app } from "../core/state.svelte";
import { T } from "../core/texts.svelte";
import { learnNote, learnTarget, liveLevel, ringFill } from "../modes/learn";
import type { RoundResult } from "../modes/result";
import type { CapState } from "../ui/Cap.svelte";

export type Caps = Record<string, CapState>;

/** A key this many times slower than the goal is empty. */
const SLOWEST = 2;
/** How many of the slowest keys show their time all the time. */
const SLOW_KEYS = 3;
/** The board counts as full only when at least this many letters were timed. */
const FULL_FROM = 20;

/** Maps progress to the height of the fill. The surface must not cut through the legend at the foot of the key: the
 * first fifth of the way stays below it, the rest above it. Only a key at its target is full to the top. */
const POUR = [
  { from: 0, low: 0, high: 0.18 },
  { from: 0.2, low: 0.56, high: 0.88 },
] as const;

/** poured is the height of the fill for this share of the way to the target. */
function poured(share: number): number {
  if (share >= 1) return 1;
  const [under, over] = POUR;
  if (share < over.from) return (Math.max(0, share) / over.from) * under.high;
  return over.low + ((share - over.from) / (1 - over.from)) * (over.high - over.low);
}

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

const typed = (l: Letter) => l.count > 0 || (app.liveLetters[l.char]?.[1] ?? 0) > 0;

/** learnCaps shows the mastery of every open letter, the letter in progress and the one that unlocks next. The letter
 * in progress changes while the user types; the others change at the end of the round. `landed` is the round just
 * finished: its changes show on the keys, and a key it brought to the target lights. */
export function learnCaps(landed: RoundResult | null = null, numbers = false): Caps {
  const s = app.learn;
  const target = learnTarget();
  if (!s || !target) return {};
  const out: Caps = {};
  s.letters.forEach((l, i) => {
    if (!l.open) {
      if (l === s.letters[s.unlocked]) out[l.char] = { fill: 0, ahead: true, tip: T.letter.next };
      return;
    }
    const work = l === target.letter;
    const level = work ? liveLevel(l) : Math.floor(l.level);
    const d = landed?.letters?.find((x) => x.char === l.char)?.d;
    const picked = l.char === app.learnPick;
    const known = work ? typed(l) : l.count > 0;
    const note = known || work ? learnNote(l, level) : "";
    out[l.char] = {
      fill: known ? poured(ringFill(level, s)) : 0,
      num: known ? `${level}%` : undefined,
      show: numbers || work,
      gain: d ? signed(d) : undefined,
      filled: !!d && level >= s.mastery && level - d < s.mastery,
      work,
      order: i,
      picked,
      pick: () => app.pickLetter(l.char),
      tip: `${note} ${picked ? T.letter.unpick : T.letter.pick}`.trim(),
      name: `${l.char.toUpperCase()}. ${note}`.trim(),
    };
  });
  return out;
}

/** openCaps shows the open letters with their mastery only: a card between two rounds has no letter in progress and
 * nothing to click on the board. */
export function openCaps(): Caps {
  const out: Caps = {};
  for (const [key, { fill, num, ahead }] of Object.entries(learnCaps())) if (!ahead) out[key] = { fill, num };
  return out;
}

const signed = (d: number) => (d > 0 ? `+${d}` : `−${-d}`);

/** paceMark is the time per key at the speed goal, in ms: five keys a word, 60 000 ms a minute. It depends on the goal
 * only, so a faster round never empties a key. */
function paceMark(): number {
  const goal = app.practice?.goal ?? 0;
  return goal > 0 ? Math.round(12000 / goal) : 0;
}

/** boardFull tells whether every timed key keeps the pace of the goal. */
export function boardFull(): boolean {
  const mark = paceMark();
  const timed = (app.practice?.letters ?? []).filter((l) => l.avgMs > 0);
  return mark > 0 && timed.length >= FULL_FROM && timed.every((l) => l.avgMs <= mark);
}

/** pairsNote lists the slow letter pairs of a round with their times, and the pairs the next round has more of. */
export function pairsNote(r: RoundResult): string {
  const pairs = r.pairs.map((p) => `${p.pair} ${Math.round(p.now)}`).join(", ");
  return [pairs && `${T.result.pairs}: ${pairs}.`, r.next?.length && `${T.result.more}: ${r.next.join(", ")}.`]
    .filter(Boolean)
    .join(" ");
}

/** practiceCaps shows how close every letter is to the pace of the goal; the slowest show their time. After a round
 * (`landed`), the keys of its slow pairs name them in their tip. */
export function practiceCaps(landed: RoundResult | null = null, numbers = false): Caps {
  const mark = paceMark();
  const letters = app.practice?.letters ?? [];
  const slow = new Set(
    letters
      .filter((l) => mark && l.avgMs > mark)
      .sort((a, b) => b.avgMs - a.avgMs)
      .slice(0, SLOW_KEYS),
  );
  return Object.fromEntries(
    letters.map((l, i) => {
      const ms = Math.round(l.avgMs);
      const fill = ms && mark ? poured((SLOWEST - ms / mark) / (SLOWEST - 1)) : 0;
      const pairs = (landed?.pairs ?? []).filter((p) => p.pair.includes(l.char));
      const said = ms
        ? [T.letter.pace(l.char, ms, mark), ...pairs.map((p) => `${p.pair}: ${Math.round(p.now)} ${T.live.ms}.`)].join(
            " ",
          )
        : undefined;
      return [
        l.char,
        { fill, num: ms ? `${ms}` : undefined, show: numbers || slow.has(l), order: i, tip: said, name: said },
      ];
    }),
  );
}

/** fullCaps fills these keys and leaves the rest locked. */
export const fullCaps = (keys: Iterable<string>, fill = 1): Caps =>
  Object.fromEntries([...keys].map((k, i) => [k, { fill, order: i }]));
