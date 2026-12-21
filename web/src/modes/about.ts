// Everything the page knows about one letter, for the screens that explain the key pointed at (the stats, a round's
// result): the numbers shown above the board (ui/Band.svelte), the marks on the other keys (typing/caps.ts) and the
// key's accessible name. Learn and Practice share one letter model, so a letter has the same numbers in both.

import type { Letter } from "../core/api-types";
import { app, type Mode } from "../core/state.svelte";
import { T } from "../core/texts.svelte";
import { learnTarget, liveLevel } from "./learn";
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
  /** mastery in %, null before the first press */
  level: number | null;
  /** ms per press, null before the first timed press */
  ms: number | null;
  presses: number;
  /** the keys hit instead of this letter, the most frequent first */
  slips: { key: string; n: number }[];
  pairs: SlowPair[];
  /** what the letter's key fills up to, "" when there is nothing to add */
  note: string;
  /** still locked: the letter that unlocks next */
  ahead: boolean;
}

/** paceMark is the time per key at the speed goal, in ms: five keys a word, 60 000 ms a minute. It depends on the goal
 * only, so a faster round never empties a key. */
export function paceMark(): number {
  const goal = app.practice?.goal ?? 0;
  return goal > 0 ? Math.round(12000 / goal) : 0;
}

/** slowPairs is the slow pairs, the slowest first. After a round: the pairs the next one brings more of, then those
 * the round typed that are no longer among them. */
export function slowPairs(mode: Mode, landed: RoundResult | null): SlowPair[] {
  const known = app.practice?.pairs ?? [];
  const next = landed ? (landed.next ?? []) : mode === "practice" ? known.map((p) => p.pair) : [];
  const typed = landed?.pairs ?? [];
  const all = new Set([...next, ...(landed?.next ? typed : known).map((p) => p.pair)]);
  return [...all].map((pair) => {
    const move = typed.find((p) => p.pair === pair);
    const ms = known.find((p) => p.pair === pair)?.cost ?? move?.was;
    return { pair, ms: ms ? Math.round(ms) : null, now: move ? Math.round(move.now) : null, next: next.includes(pair) };
  });
}

function noteOf(l: Letter, level: number | null, mode: Mode): string {
  if (mode === "practice") return paceMark() ? T.letter.fullAt(`${paceMark()} ${T.live.ms}`) : "";
  const s = app.learn;
  const t = learnTarget();
  if (!s || !t || l.char === app.learnPick) return "";
  if (l === t.next || (l === t.letter && !t.holding))
    return t.next && !t.holding ? T.letter.opensAt(t.next.char, s.mastery) : "";
  if (l === t.letter && (level ?? 0) < s.mastery) return T.letter.workUntil(s.mastery);
  return T.letter.fullAt(`${s.mastery}%`);
}

/** about gathers what is known about a letter; null for a key that is no letter, or one still locked in Learn. */
export function about(char: string, mode: Mode, landed: RoundResult | null = null): About | null {
  const l = app.learn?.letters.find((x) => x.char === char);
  const timed = app.practice?.letters.find((x) => x.char === char) ?? l;
  if (!l || !timed) return null;
  const ahead = mode === "learn" && !l.open;
  if (ahead && l !== learnTarget()?.next) return null;
  // the letter in progress counts the round being typed, as its key does
  const live = mode === "learn" && l === learnTarget()?.letter;
  const typed = l.count > 0 || (live && (app.liveLetters[char]?.[1] ?? 0) > 0);
  const level = typed ? (live ? liveLevel(l) : Math.floor(l.level)) : null;
  return {
    char,
    level,
    ms: Math.round(timed.avgMs) || null,
    presses: l.count,
    slips: (app.learn?.confusions ?? []).filter((c) => c.want === char).map((c) => ({ key: c.typed, n: c.n })),
    pairs: slowPairs(mode, landed).filter((p) => p.pair.includes(char)),
    note: noteOf(l, level, mode),
    ahead,
  };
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
    a.ahead ? T.letter.next : "",
    a.level === null ? "" : `${a.level}% ${T.letter.mastery}`,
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
