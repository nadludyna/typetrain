// What the board's keys say in each mode. One meaning everywhere: a key is full when it is where the mode wants it.
// In Learn that is the mastery mark, in Practice the pace of your speed goal: a mark that stands still while you type
// toward it, so the board only ever fills as you get better.

import type { Letter } from "../core/api-types";
import { app } from "../core/state.svelte";
import { T } from "../core/texts.svelte";
import { learnNote, learnTarget, liveLevel, ringFill } from "../modes/learn";
import type { RoundResult } from "../modes/result";
import type { CapState } from "../ui/Cap.svelte";

export type Caps = Record<string, CapState>;

/** A key that takes this many times what the goal asks, or more, stands empty. */
const SLOWEST = 2;
/** How many of the keys that hold a round back say their time on the board at rest. */
const SLOW_KEYS = 3;
/** The board is full when every key typed keeps the goal's pace: said only once most of the alphabet was typed. */
const FULL_FROM = 20;

/** How full a key stands, a share of its way to the mark at a time. The surface keeps clear of the legend, which stands
 * at the cap's foot: the first steps are under it, all the rest over it. A key just short of its mark is near the brim,
 * and the brim itself still tells the one that is there. */
const POUR = [
  { from: 0, low: 0, high: 0.18 },
  { from: 0.2, low: 0.56, high: 0.88 },
] as const;

/** poured is how full a key stands at this share of the way to its mark. */
function poured(share: number): number {
  if (share >= 1) return 1;
  const [under, over] = POUR;
  if (share < over.from) return (Math.max(0, share) / over.from) * under.high;
  return over.low + ((share - over.from) / (1 - over.from)) * (over.high - over.low);
}

const typed = (l: Letter) => l.count > 0 || (app.liveLetters[l.char]?.[1] ?? 0) > 0;

/** learnCaps: every open letter as full as it is mastered, the one in work and the one that opens next marked. The
 * letter in work counts on as you type it; the others stand still through a round and take what it gave them at its
 * end, all at once: landed is that round, and a key it brought to the mark lights. numbers: every key says its
 * mastery (the stats). */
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

const signed = (d: number) => (d > 0 ? `+${d}` : `−${-d}`);

/** paceMark is the time a key may take at the speed goal, in ms: five keys a word, 60 000 ms a minute. Nothing but the
 * goal moves it: a faster round never empties a key. */
export function paceMark(): number {
  const goal = app.reinforce?.goal ?? 0;
  return goal > 0 ? Math.round(12000 / goal) : 0;
}

/** boardFull says whether every key typed keeps the goal's pace: there is nothing left to fill at this goal. */
export function boardFull(): boolean {
  const mark = paceMark();
  const timed = (app.reinforce?.letters ?? []).filter((l) => l.avgMs > 0);
  return mark > 0 && timed.length >= FULL_FROM && timed.every((l) => l.avgMs <= mark);
}

/** practiceCaps: every letter as full as it keeps up with the goal; the slowest say their time, so what holds a round
 * back is read off the board at rest. */
export function practiceCaps(numbers = false): Caps {
  const mark = paceMark();
  const letters = app.reinforce?.letters ?? [];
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
      const said = ms ? T.letter.pace(l.char, ms, mark) : undefined;
      return [
        l.char,
        { fill, num: ms ? `${ms}` : undefined, show: numbers || slow.has(l), order: i, tip: said, name: said },
      ];
    }),
  );
}

/** fullCaps: these keys full, the rest bare (Basics' line, the last letter's card, the first visit's answers). */
export const fullCaps = (keys: Iterable<string>, fill = 1): Caps =>
  Object.fromEntries([...keys].map((k, i) => [k, { fill, order: i }]));
