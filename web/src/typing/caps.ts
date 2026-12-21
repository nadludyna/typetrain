// What the board's keys say in each mode. One meaning everywhere: a key is full when it is where the mode wants it.
// In Learn that is the mastery mark, in Practice the time a key may take at your goal speed.

import type { Letter } from "../core/api-types";
import { app } from "../core/state.svelte";
import { T } from "../core/texts.svelte";
import { learnNote, learnTarget, liveLevel, ringFill } from "../modes/learn";
import type { RoundResult } from "../modes/result";
import type { CapState } from "../ui/Cap.svelte";

export type Caps = Record<string, CapState>;

/** A key this much slower than its mark, or more, stands empty. */
const SLOWEST = 1.45;

/** poured is how full a key stands at this share of the way to its mark: short of the mark the colour stays under the
 * legend, so the letter always reads, and the last step fills the key to the brim at once: a full key is told from a
 * nearly full one at a glance. */
const poured = (share: number) => (share >= 1 ? 1 : Math.max(0, share) * 0.54);

const typed = (l: Letter) => l.count > 0 || (app.liveLetters[l.char]?.[1] ?? 0) > 0;

/** learnCaps: every open letter as full as it is mastered, the one in work and the one that opens next marked. The
 * letter in work counts on as you type it; the others stand still through a round and take what it gave them at its
 * end, all at once: landed is that round. numbers: every key says its mastery (the stats). */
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

/** paceMark is the time a key may take, in ms: what the speed goal asks of it, or, once you are past the goal, your
 * own usual time, so the keys that hold you back still show. */
export function paceMark(): number {
  const s = app.reinforce;
  if (!s) return 0;
  const timed = s.letters.filter((l) => l.avgMs > 0);
  const presses = timed.reduce((n, l) => n + l.count, 0);
  const usual = presses ? timed.reduce((n, l) => n + l.avgMs * l.count, 0) / presses : Number.POSITIVE_INFINITY;
  const goal = s.goal > 0 ? 12000 / s.goal : Number.POSITIVE_INFINITY; // five keys a word, 60 000 ms a minute
  const mark = Math.min(usual, goal);
  return Number.isFinite(mark) ? Math.round(mark) : 0;
}

/** practiceCaps: every letter as full as it is fast. */
export function practiceCaps(numbers = false): Caps {
  const mark = paceMark();
  return Object.fromEntries(
    (app.reinforce?.letters ?? []).map((l, i) => {
      const ms = Math.round(l.avgMs);
      const fill = ms && mark ? poured((SLOWEST - ms / mark) / (SLOWEST - 1)) : 0;
      const said = ms ? T.letter.pace(l.char, ms, mark) : undefined;
      return [l.char, { fill, num: ms ? `${ms}` : undefined, show: numbers, order: i, tip: said, name: said }];
    }),
  );
}

/** fullCaps: these keys full, the rest bare (Basics' line, the last letter's card, the first visit's answers). */
export const fullCaps = (keys: Iterable<string>, fill = 1): Caps =>
  Object.fromEntries([...keys].map((k, i) => [k, { fill, order: i }]));
