// What a round did, as its result shows it: the mode's own measure first,
// then what the round changed, on the screen that takes the round's place (Result.svelte).

import type { History, Move, Round } from "../core/api-types";
import type { WordSpeed } from "../core/round";

/** How many rounds before this one a result compares it with. */
const PAST_ROUNDS = 10;

export type MeasureKind = "accuracy" | "speed" | "steadiness";

/** One measure of the round, with the same measure of the rounds before it. */
export interface Measure {
  kind: MeasureKind;
  value: number;
  past: number[]; // oldest first
  mark?: number; // the mode's bar: Learn's unlock accuracy, Practice's speed goal
}

/** What a round changed. */
export type Change =
  | { kind: "letter"; letter: string }
  | { kind: "level"; up: boolean; words: number } // Practice's word level
  | { kind: "goal"; from: number; to: number }
  | { kind: "struck" } // its difficulty's mistake limit ended the round
  | { kind: "passed" } // it ran its length under that limit
  | { kind: "measuring"; n: number; of: number }; // Practice's first rounds, which set the goal where the typist is

export interface RoundResult {
  measures: Measure[]; // the mode's own first
  changes: Change[];
  tired: boolean;
  words: WordSpeed[]; // the round's words, in the order typed
  pairs: Move[]; // the weak letter pairs the round typed, with what each cost in the round
  next?: string[]; // Practice's weak pairs the next round leans on
  /** letters: Learn's letters whose mastery the round changed, in the order they open: mastery after it and the change */
  letters?: { char: string; now: number; d: number }[];
}

/** previous is the rounds before this one, oldest first, from a history that holds this round first. */
export function previous(history: Round[], n = PAST_ROUNDS): Round[] {
  return history.slice(1, n + 1).reverse();
}

/** signed is a change as it is written on a key and in the stats. */
export const signed = (d: number) => (d > 0 ? `+${d}` : `−${-d}`);

export const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

/** latest is the mean of one number over the newest n rounds of a history, rounded; 0 with no rounds. */
export function latest(history: Round[], n: number, of: (r: Round) => number): number {
  return history.length ? Math.round(mean(history.slice(0, n).map(of))) : 0;
}

/** daysOf is how many days the rounds took, from the first one to now. The server sends only the last rounds: null when
 * the first one is not among them. */
export function daysOf({ rounds, count }: History, now = Date.now()): number | null {
  const first = rounds.at(-1);
  if (!first || count > rounds.length) return null;
  return Math.max(1, Math.ceil((now - Date.parse(first.finishedAt)) / 86_400_000));
}

const read: Record<MeasureKind, (r: Round) => number | null | undefined> = {
  accuracy: (r) => r.accuracy,
  speed: (r) => r.wpm,
  steadiness: (r) => r.consistency,
};

/**
 * measures is the round's measures in the mode's order, each with the rounds
 * before it from the mode's history (newest first, this round at its head).
 * A measure with no value (steadiness of a short round) is left out; the mark
 * belongs to the first measure.
 */
export function measures(
  order: MeasureKind[],
  values: Record<MeasureKind, number | null>,
  history: Round[],
  mark?: number,
): Measure[] {
  const before = previous(history);
  const out: Measure[] = [];
  for (const kind of order) {
    const value = values[kind];
    if (value === null) continue;
    const past = before.map(read[kind]).filter((v): v is number => typeof v === "number");
    out.push(out.length === 0 && mark ? { kind, value, past, mark } : { kind, value, past });
  }
  return out;
}

/** How many rounds a round must have behind it before it can be called the best of them. */
const BEST_OF = 3;

/** best is how many rounds before it the measure beats, when it beats every one of them; null when it does not, or they are too few. */
export function best(m: Measure): number | null {
  if (m.past.length < BEST_OF || m.past.some((v) => Math.round(v) >= Math.round(m.value))) return null;
  return m.past.length;
}

/** reachedGoal tells a round at its speed goal or faster. A round that the mistake limit ended failed, however fast. */
export function reachedGoal(r: RoundResult): boolean {
  if (r.changes.some((c) => c.kind === "struck")) return false;
  const m = r.measures[0];
  return m?.kind === "speed" && m.mark !== undefined && short(m) === 0;
}

/** short is how far the measure is from the mode's mark, rounded up; 0 once it is reached or where there is none. */
export function short(m: Measure): number {
  return m.mark === undefined ? 0 : Math.max(0, Math.ceil(m.mark - m.value));
}
