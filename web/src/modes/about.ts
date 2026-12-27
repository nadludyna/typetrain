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

/** Two letters the user types slowly, or wrong, one after the other. */
export interface SlowPair {
  pair: string;
  /** how weak it was over the last rounds; of a round just finished, over those before it: the time to its second letter
   * in ms, or how often that one was mistyped, where that makes it weak */
  n: number;
  unit: "ms" | "×";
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
    const n = move?.was ?? now?.cost ?? 0;
    const unit = (move ?? now)?.misses ? "×" : "ms";
    return { pair, n: Math.round(n), unit, now: move ? Math.round(move.now) : null, next: !!now };
  });
}

/** nextPairs is the pairs that the next Practice round brings more of. */
export const nextPairs = (landed: RoundResult | null) => slowPairs("practice", landed).filter((p) => p.next);

/** pairText is a pair with one of its numbers, as short as on a key: its mistakes have their sign there, and the time has
 * none. */
export const pairText = (p: SlowPair, n = p.n) => `${p.pair} ${n}${p.unit === "×" ? "×" : ""}`;

/** pairsText is these pairs with their numbers and units, in words. */
const pairsText = (pairs: SlowPair[], n: (p: SlowPair) => number) =>
  pairs.map((p) => pairText(p, n(p)) + (p.unit === "ms" ? ` ${T.live.ms}` : "")).join(", ");

/** pairsLabel says what these pairs are, and what is counted in them. */
export function pairsLabel(pairs: SlowPair[]): string {
  const counts = (unit: SlowPair["unit"]) => pairs.some((p) => p.unit === unit);
  return [T.letter.weakPairs, counts("ms") && T.live.ms, counts("×") && T.letter.mistakes].filter(Boolean).join(", ");
}

/** pairsSign is one of them, shown beside the label: with its number where all count the same, else by its letters, as the
 * line has no room for more. */
export function pairsSign(pairs: SlowPair[]): string {
  const [first] = pairs;
  if (!first) return "";
  return pairs.every((p) => p.unit === first.unit) ? pairText(first) : first.pair;
}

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

/** goalOf says where the letter's line goes in Learn: the letter it opens, or its goal; of the letter that opens next, by
 * which one it does. */
function goalOf(l: Letter): About["goal"] {
  const s = app.learn;
  const t = learnTarget();
  if (!s || !t || l.char === app.learnPick || (!l.open && l !== t.next)) return null;
  const at = `${s.mastery}%`;
  if (l === t.next) return t.holding ? null : goalAt(at, T.letter.opensOnce(t.letter.char));
  if (l === t.letter && !t.holding) return t.next ? goalAt(at, T.letter.opensAt(t.next.char)) : null;
  return goalAt(at);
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

/** pairsNow lists the letter's slow pairs in the round just finished, with their numbers; "" for none. */
export function pairsNow(a: About): string {
  const typed = a.pairs.filter((p) => p.now !== null);
  return typed.length ? `${T.result.now}: ${pairsText(typed, (p) => p.now ?? 0)}` : "";
}

/** aboutName says all of it in words: the accessible name of the key. */
export function aboutName(a: About): string {
  const goal = a.goal ? `${a.goal.says} ${a.goal.at}` : "";
  const parts = [
    a.char.toUpperCase(),
    a.ahead ? goal || T.letter.opens(a.ahead) : "",
    a.level === null ? "" : levelText(a.level),
    a.ms === null ? "" : `${a.ms} ${T.live.ms} ${T.letter.perPress}`,
    `${a.presses} ${T.letter.presses(a.presses)}`,
    a.ahead ? "" : goal,
    a.slips.length ? `${T.letter.instead(a.char)}: ${a.slips.map((s) => `${s.key} ${s.n}×`).join(", ")}` : "",
    a.pairs.length ? `${T.letter.weakPairs}: ${pairsText(a.pairs, (p) => p.n)}` : "",
    pairsNow(a),
  ];
  return `${parts.filter(Boolean).join(". ")}.`;
}
