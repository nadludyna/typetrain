// Everything the page knows about one letter, for the stats, which explain the key pointed at: the numbers shown above
// the board (ui/Band.svelte), the marks on the other keys (typing/caps.ts) and the key's accessible name. Learn and
// Practice share one letter model, so a letter has the same numbers in both; each mode has its own function for what it
// says about them (learnLetter, practiceLetter), named in the table of the modes.

import type { Letter } from "../core/api-types";
import { app, type Mode } from "../core/state.svelte";
import { T } from "../core/texts.svelte";
import { learnTarget, levelText, liveLevel, pressed } from "./learn";
import { speedGoal } from "./practice";
import { msPerKey, type RoundResult } from "./result";

/** Two letters the user types slowly one after the other. */
export interface SlowPair {
  pair: string;
  /** the time to the second letter over the last rounds, in ms; of a round just finished, over those before it */
  ms: number;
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
  /** where the letter's line ends, in words, and its number; null when there is nothing to add */
  goal: { says: string; at: string } | null;
  /** still locked: its turn to open, 1 for the next one; 0 for an open letter */
  ahead: number;
  /** a click on its key makes the rounds practice it */
  pick: boolean;
}

/** paceMark is the time per key at the speed goal, in ms; 0 while there is no goal. It depends on the goal only, so a
 * faster round never empties a key. */
export function paceMark(): number {
  const goal = speedGoal();
  return goal ? Math.round(msPerKey(goal)) : 0;
}

/** slowPairs is the slow pairs that the mode's next round brings more of, then the others of the round just finished. */
function slowPairs(mode: Mode, landed: RoundResult | null): SlowPair[] {
  const next = app.leans[mode].pairs;
  const typed = landed?.pairs ?? [];
  return [...new Set([...next, ...typed].map((p) => p.pair))].map((pair) => {
    const move = typed.find((p) => p.pair === pair);
    const now = next.find((p) => p.pair === pair);
    const ms = move?.was ?? now?.cost ?? 0;
    return { pair, ms: Math.round(ms), now: move ? Math.round(move.now) : null, next: !!now };
  });
}

/** nextPairs is the pairs that the next Practice round brings more of. */
export const nextPairs = (landed: RoundResult | null) => slowPairs("practice", landed).filter((p) => p.next);

const learnt = (char: string) => app.learn?.letters.find((l) => l.char === char);

/** numbersOf is what the modes say alike about a letter. */
function numbersOf(l: Letter, pairs: SlowPair[]) {
  const timed = app.practice?.letters.find((x) => x.char === l.char) ?? l; // the time on Practice's keys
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

const goalAt = (at: string, says = T.goal.label.toLowerCase()) => ({ says, at });

/** goalOf says where the letter's line goes in Learn: the letter it opens, or its goal. */
function goalOf(l: Letter): About["goal"] {
  const s = app.learn;
  const t = learnTarget();
  if (!s || !t || l.char === app.learnPick || (!l.open && l !== t.next)) return null;
  if (l === t.next || (l === t.letter && !t.holding))
    return t.next && !t.holding ? goalAt(`${s.mastery}%`, T.letter.opensAt(t.next.char)) : null;
  return goalAt(`${s.mastery}%`);
}

/** learnLetter is what is known about a letter in Learn, a locked one too; null for a key that is no letter. */
export function learnLetter(char: string, landed: RoundResult | null = null): About | null {
  const l = learnt(char);
  const t = learnTarget();
  if (!l) return null;
  const numbers = numbersOf(l, slowPairs("learn", landed));
  // the letter in progress counts the round being typed, as its key does
  const live = l === t?.letter && pressed(l);
  const level = live ? liveLevel(l) : numbers.level;
  return { ...numbers, main: "level", level, goal: goalOf(l), ahead: turnOf(l), pick: l.open };
}

/** practiceLetter is what is known about a letter in Practice, where every letter is open; null for any other key. */
export function practiceLetter(char: string, landed: RoundResult | null = null): About | null {
  const l = learnt(char);
  if (!l) return null;
  const goal = paceMark() ? goalAt(`${paceMark()} ${T.live.ms} (${speedGoal()} ${T.live.wpm})`) : null;
  return { ...numbersOf(l, slowPairs("practice", landed)), main: "ms", goal, ahead: 0, pick: false };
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
    a.level === null ? "" : levelText(a.level),
    a.ms === null ? "" : `${a.ms} ${T.live.ms} ${T.letter.perPress}`,
    `${a.presses} ${T.letter.presses(a.presses)}`,
    a.goal ? `${a.goal.says} ${a.goal.at}` : "",
    a.slips.length ? `${T.letter.instead(a.char)}: ${a.slips.map((s) => `${s.key} ${s.n}×`).join(", ")}` : "",
    a.pairs.length ? `${T.letter.slowPairs}: ${a.pairs.map((p) => `${p.pair} ${p.ms} ${T.live.ms}`).join(", ")}` : "",
    pairsNow(a),
  ];
  return `${parts.filter(Boolean).join(". ")}.`;
}
