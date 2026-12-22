// Everything the page knows about one letter, for the screens that explain the key pointed at (the stats, a round's
// result): the numbers shown above the board (ui/Band.svelte), the marks on the other keys (typing/caps.ts) and the
// key's accessible name. Learn and Practice share one letter model, so a letter has the same numbers in both; each mode
// has its own function for what it says about them (learnLetter, practiceLetter), named in the table of the modes.

import type { Letter } from "../core/api-types";
import { app } from "../core/state.svelte";
import { T } from "../core/texts.svelte";
import { learnTarget, levelName, liveLevel } from "./learn";
import type { RoundResult } from "./result";

/** Two letters the user types slowly one after the other. */
export interface SlowPair {
  pair: string;
  /** the time to the second letter over the last rounds, in ms; null when it is not known */
  ms: number | null;
  /** the same in the round just finished, when the pair was in it */
  now: number | null;
  /** the next round brings more words with this pair */
  next: boolean;
}

export interface About {
  char: string;
  /** the number the mode is about, shown first */
  main: "level" | "ms";
  /** its level in %, named by levelName (modes/learn.ts); null before the first press */
  level: number | null;
  /** ms per press, null before the first timed press */
  ms: number | null;
  presses: number;
  /** the keys hit instead of this letter, the most frequent first */
  slips: { key: string; n: number }[];
  pairs: SlowPair[];
  /** what the letter's key fills up to, "" when there is nothing to add */
  note: string;
  /** still locked: its turn to open, 1 for the next one; 0 for an open letter */
  ahead: number;
  /** a click on its key makes the rounds practice it */
  pick: boolean;
}

/** paceMark is the time per key at the speed goal, in ms: five keys a word, 60 000 ms a minute. It depends on the goal
 * only, so a faster round never empties a key. */
export function paceMark(): number {
  const goal = app.practice?.goal ?? 0;
  return goal > 0 ? Math.round(12000 / goal) : 0;
}

const known = () => app.practice?.pairs ?? [];

/** slowPairs is the slow pairs, the slowest first: those of `next`, which the next round brings more of, then the
 * others, or after a Practice round only the others that it typed. */
function slowPairs(landed: RoundResult | null, next = landed?.next ?? []): SlowPair[] {
  const typed = landed?.pairs ?? [];
  const all = new Set([...next, ...(landed?.next ? typed : known()).map((p) => p.pair)]);
  return [...all].map((pair) => {
    const move = typed.find((p) => p.pair === pair);
    const ms = known().find((p) => p.pair === pair)?.cost ?? move?.was;
    return { pair, ms: ms ? Math.round(ms) : null, now: move ? Math.round(move.now) : null, next: next.includes(pair) };
  });
}

/** practicePairs is Practice's slow pairs: before a round, the next one brings more of every one of them. */
const practicePairs = (landed: RoundResult | null) =>
  slowPairs(landed, landed ? undefined : known().map((p) => p.pair));

/** nextPairs is the pairs that the next Practice round brings more of. */
export const nextPairs = (landed: RoundResult | null) => practicePairs(landed).filter((p) => p.next);

const learnt = (char: string) => app.learn?.letters.find((l) => l.char === char);

/** numbersOf is what the modes say alike about a letter. */
function numbersOf(l: Letter, pairs: SlowPair[]) {
  const timed = app.practice?.letters.find((x) => x.char === l.char) ?? l;
  return {
    char: l.char,
    level: l.count > 0 ? Math.floor(l.level) : null,
    ms: Math.round(timed.avgMs) || null,
    presses: l.count,
    slips: (app.learn?.confusions ?? []).filter((c) => c.want === l.char).map((c) => ({ key: c.typed, n: c.n })),
    pairs: pairs.filter((p) => p.pair.includes(l.char)),
  };
}

/** turnOf is how many letters open up to and with this one, 0 for one that is open. */
export function turnOf(l: Letter): number {
  const s = app.learn;
  return !s || l.open ? 0 : s.letters.indexOf(l) - s.unlocked + 1;
}

/** noteOf says what fills the letter's key in Learn: the letter it opens, or the line the rounds bring it to. */
function noteOf(l: Letter, level: number | null): string {
  const s = app.learn;
  const t = learnTarget();
  if (!s || !t || l.char === app.learnPick || (!l.open && l !== t.next)) return "";
  if (l === t.next || (l === t.letter && !t.holding))
    return t.next && !t.holding ? T.letter.opensAt(t.next.char, s.mastery) : "";
  if (l === t.letter && (level ?? 0) < s.mastery) return T.letter.workUntil(s.mastery);
  return T.letter.fullAt(`${s.mastery}%`);
}

/** learnLetter is what is known about a letter in Learn, a locked one too; null for a key that is no letter. */
export function learnLetter(char: string, landed: RoundResult | null = null): About | null {
  const l = learnt(char);
  const t = learnTarget();
  if (!l) return null;
  const numbers = numbersOf(l, slowPairs(landed));
  // the letter in progress counts the round being typed, as its key does
  const live = l === t?.letter && (l.count > 0 || !!app.liveLetters[char]?.[1]);
  const level = live ? liveLevel(l) : numbers.level;
  return { ...numbers, main: "level", level, note: noteOf(l, level), ahead: turnOf(l), pick: l.open };
}

/** practiceLetter is what is known about a letter in Practice, where every letter is open; null for any other key. */
export function practiceLetter(char: string, landed: RoundResult | null = null): About | null {
  const l = learnt(char);
  if (!l) return null;
  const note = paceMark() ? T.letter.fullAt(`${paceMark()} ${T.live.ms}`) : "";
  return { ...numbersOf(l, practicePairs(landed)), main: "ms", note, ahead: 0, pick: false };
}

/** pairsNow lists the letter's slow pairs in the round just finished, with their times; "" for none. */
export function pairsNow(a: About): string {
  const now = a.pairs.flatMap((p) => (p.now === null ? [] : [`${p.pair} ${p.now}`]));
  return now.length ? `${T.result.now}: ${now.join(", ")} ${T.live.ms}` : "";
}

/** aboutName says all of it in words: the accessible name of the key. */
export function aboutName(a: About): string {
  const parts = [
    a.char.toUpperCase(),
    a.ahead ? T.letter.opens(a.ahead) : "",
    a.level === null ? "" : `${a.level}% ${levelName()}`,
    a.ms === null ? "" : `${a.ms} ${T.live.ms} ${T.letter.perPress}`,
    `${a.presses} ${T.letter.presses(a.presses)}`,
    a.note,
    a.slips.length ? `${T.letter.instead(a.char)}: ${a.slips.map((s) => `${s.key} ${s.n}`).join(", ")}` : "",
    a.pairs.length
      ? `${T.letter.slowPairs}: ${a.pairs.map((p) => (p.ms === null ? p.pair : `${p.pair} ${p.ms} ${T.live.ms}`)).join(", ")}`
      : "",
    pairsNow(a),
  ];
  return `${parts.filter(Boolean).join(". ")}.`;
}
