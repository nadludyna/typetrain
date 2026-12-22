// What the keys show in each mode. A key is full when its letter has reached the target of the mode: the mastery mark
// in Learn, the pace of the speed goal in Practice. The targets do not move while the user types, so a key only fills
// as the user gets better.

import type { LearnStats, Letter } from "../core/api-types";
import { app } from "../core/state.svelte";
import { T } from "../core/texts.svelte";
import { type About, aboutName, learnLetter, paceMark, practiceLetter, type SlowPair, turnOf } from "../modes/about";
import { learnNote, learnTarget, liveLevel } from "../modes/learn";
import { type RoundResult, signed } from "../modes/result";
import type { CapState } from "../ui/Cap.svelte";

export type Caps = Record<string, CapState>;

/** A key this many times slower than the goal is empty. */
const SLOWEST = 2;
/** How many of the slowest keys show their time all the time. */
const SLOW_KEYS = 3;
/** The board counts as full only when at least this many letters were timed. */
const FULL_FROM = 20;

/** A scale maps a value to the height of the fill, linear between its points; the last point is the target, and only a
 * key at its target is full to the top. The surface must not cut through the legend at the foot of the key, so the
 * height jumps over it. A key that was typed has some fill at any value: it must not look untouched. */
type Scale = readonly (readonly [value: number, height: number])[];
/** how near the pace of the goal is: 0 at SLOWEST times slower, 1 at the goal */
const PACE: Scale = [
  [0, 0.1],
  [0.2, 0.18],
  [0.2, 0.56],
  [1, 0.88],
];
/** The mastery of a letter in percent. The height is near the number on the key; accuracy starts high, so from ringFrom
 * on it rises faster. */
const mastery = (s: Pick<LearnStats, "ringFrom" | "mastery">): Scale => [
  [0, 0.1],
  [50, 0.18],
  [50, 0.56],
  [s.ringFrom, 0.68],
  [s.mastery, 0.9],
];

function poured(value: number, scale: Scale): number {
  const at = Math.max(0, value);
  const i = scale.findIndex(([v]) => v > at);
  const [[from, low] = [0, 0], [to, high] = [0, 0]] = scale.slice(i - 1, i + 1);
  return i < 0 ? 1 : low + ((at - from) / (to - from)) * (high - low);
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

/** learnCaps shows the level of every open letter, the letter in progress and the one that opens next; the other locked
 * letters only say when their turn comes. The letter in progress changes while the user types; the others change at the
 * end of the round. `landed` is the round just finished: its changes show on the keys, and a key it brought to the
 * target lights. `explained`: every key shows its number, and the screen explains the key pointed at itself (explain,
 * below), so the keys have no tips. `started`: a round is being typed, and no letter can be picked: a pick starts a new
 * round, so a stray click would lose this one. */
export function learnCaps(landed: RoundResult | null = null, explained = false, started = false): Caps {
  const s = app.learn;
  const target = learnTarget();
  if (!s || !target) return {};
  const out: Caps = {};
  s.letters.forEach((l, i) => {
    const known = explained ? learnLetter(l.char, landed) : null;
    if (!l.open) {
      const turn = turnOf(l);
      const opens = T.letter.opens(turn);
      out[l.char] = {
        fill: 0,
        ahead: turn === 1,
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
    const gain = d && d !== Math.floor(l.level) ? signed(d) : undefined;
    const picked = l.char === app.learnPick;
    const pressed = work ? typed(l) : l.count > 0;
    const note = pressed || work ? learnNote(l, level) : "";
    out[l.char] = {
      fill: pressed ? poured(level, mastery(s)) : 0,
      num: pressed ? `${level}%` : undefined,
      show: explained || work,
      gain,
      filled: !!d && level >= s.mastery && level - d < s.mastery,
      work,
      order: i,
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

/** openCaps shows the open letters with their mastery only: a card between two rounds has no letter in progress and
 * nothing to click on the board. */
export function openCaps(): Caps {
  const out: Caps = {};
  for (const [key, { fill, num, ahead, closed }] of Object.entries(learnCaps()))
    if (!ahead && !closed) out[key] = { fill, num };
  return out;
}

/** boardFull tells whether every timed key keeps the pace of the goal. */
export function boardFull(): boolean {
  const mark = paceMark();
  const timed = (app.practice?.letters ?? []).filter((l) => l.avgMs > 0);
  return mark > 0 && timed.length >= FULL_FROM && timed.every((l) => l.avgMs <= mark);
}

/** practiceCaps shows how close every letter is to the pace of the goal; the slowest show their time. After a round
 * (`landed`), the keys of its slow pairs name them in their tip. `explained` as in learnCaps. */
export function practiceCaps(landed: RoundResult | null = null, explained = false): Caps {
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
      const cap: CapState = {
        fill: ms && mark ? poured((SLOWEST - ms / mark) / (SLOWEST - 1), PACE) : 0,
        num: ms ? `${ms}` : undefined,
        unit: T.live.ms,
        show: explained || slow.has(l),
        order: i,
      };
      const known = explained ? practiceLetter(l.char, landed) : null;
      if (known) cap.name = aboutName(known);
      else if (ms) {
        const pairs = (landed?.pairs ?? []).filter((p) => p.pair.includes(l.char));
        cap.tip = [
          T.letter.pace(l.char, ms, mark),
          ...pairs.map((p) => `${p.pair}: ${Math.round(p.now)} ${T.live.ms}.`),
        ].join(" ");
        cap.name = cap.tip;
      }
      return [l.char, cap];
    }),
  );
}

type Marks = Record<string, Pick<CapState, "slips" | "pair">>;

const chip = (p: SlowPair) => ({ text: p.ms === null ? p.pair : `${p.pair} ${p.ms}`, next: p.next });
/** two pairs on one key: their letters only, there is no room for two times */
const both = (a: { text: string; next: boolean }, p: SlowPair) => ({
  text: `${a.text.split(" ")[0]} ${p.pair}`,
  next: a.next || p.next,
});

/** pairMarks puts each pair on a key: on the other key of a pair of `of`, the letter pointed at; with no letter
 * pointed at on the second key, where the time is lost, or on the first if the second has a pair already. */
function pairMarks(pairs: SlowPair[], of = ""): Marks {
  const out: Marks = {};
  // a doubled letter has one key only, so it takes it first
  const order = [...pairs].sort((a, b) => Number(a.pair[0] !== a.pair[1]) - Number(b.pair[0] !== b.pair[1]));
  for (const p of order) {
    const [a = "", b = ""] = p.pair;
    const free = [b, a].find((k) => !out[k]?.pair) ?? b;
    const key = of ? (a === of ? b : a) : free;
    const had = out[key]?.pair;
    out[key] = { pair: had ? both(had, p) : chip(p) };
  }
  return out;
}

/** explain adds the marks of one letter to the other keys: how often each was hit instead of it, and its slow pairs.
 * With no letter pointed at, the marks are those of the letter in progress in Learn and all pairs of the next round
 * in Practice. `only` is the keys these marks are about, for the board to dim the rest; "" at rest. */
export function explain(caps: Caps, letter: About | null, rest: { slips: About["slips"]; pairs: SlowPair[] }) {
  const slips = letter ? letter.slips : rest.slips;
  const marks = pairMarks(letter ? letter.pairs : rest.pairs, letter?.char);
  for (const s of slips) marks[s.key] = { ...marks[s.key], slips: s.n };
  const out = { ...caps };
  for (const [key, mark] of Object.entries(marks)) out[key] = { fill: 0, closed: !caps[key], ...caps[key], ...mark };
  const work = letter?.ahead === 1 ? (learnTarget()?.letter.char ?? "") : "";
  return { caps: out, only: letter ? [letter.char, work, ...Object.keys(marks)].join("") : "" };
}

/** fullCaps fills these keys and leaves the rest locked. */
export const fullCaps = (keys: Iterable<string>, fill = 1): Caps =>
  Object.fromEntries([...keys].map((k, i) => [k, { fill, order: i }]));
