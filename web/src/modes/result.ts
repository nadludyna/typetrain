// What a round did, as its result shows it: the mode's own measure first,
// then what the round changed, on the screen that takes the round's place (Result.svelte).

import type { Move, Round, Sample } from "../core/api-types";
import type { WordSpeed } from "../core/round";

/** How many mistyped letters a result names. */
const MISSED = 3;

/** How many rounds before this one a result compares it with. */
const PAST_ROUNDS = 10;

export type MeasureKind = "accuracy" | "speed" | "steadiness";

/** One measure of the round, with the same measure of the rounds before it. */
export interface Measure {
  kind: MeasureKind;
  value: number;
  past: number[]; // oldest first
  mark?: number; // the mode's bar: Learn's unlock accuracy, Reinforce's speed goal
}

/** What a round changed. */
export type Change =
  | { kind: "letter"; letter: string }
  | { kind: "level"; up: boolean; words: number } // Reinforce's word level
  | { kind: "goal"; from: number; to: number }
  | { kind: "struck" } // its difficulty's mistake limit ended the round
  | { kind: "passed"; difficulty: "expert" | "master" }; // it ran its length under that limit

export interface RoundResult {
  measures: Measure[]; // the mode's own first
  changes: Change[];
  tired: boolean;
  words: WordSpeed[]; // the round's words, in the order typed
  pairs: Move[]; // the weak letter pairs the round typed: what each cost before, and in the round
  missed: string[]; // the letters typed with a mistake, the worst first
  screen: boolean; // whether the result opens as a screen of its own (Reinforce), or is its line only (Learn)
}

/** missed is the letters a round's samples were mistyped at, the most mistyped first, at most a few. */
export function missed(samples: Sample[]): string[] {
  const errors = new Map<string, number>();
  for (const s of samples) if (s.errors > 0) errors.set(s.char, (errors.get(s.char) ?? 0) + s.errors);
  return [...errors]
    .sort((a, b) => b[1] - a[1])
    .slice(0, MISSED)
    .map(([char]) => char);
}

/** previous is the rounds before this one, oldest first, from a history that holds this round first. */
export function previous(history: Round[], n = PAST_ROUNDS): Round[] {
  return history.slice(1, n + 1).reverse();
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

/** delta is the measure against the round before, rounded; null for a first round. */
export function delta(m: Measure): number | null {
  const last = m.past.at(-1);
  return last === undefined ? null : Math.round(m.value) - Math.round(last);
}

/** How many rounds a round must have behind it before it can be called the best of them. */
const BEST_OF = 3;

/** best is how many rounds before it the measure beats, when it beats every one of them; null when it does not, or they are too few. */
export function best(m: Measure): number | null {
  if (m.past.length < BEST_OF || m.past.some((v) => Math.round(v) >= Math.round(m.value))) return null;
  return m.past.length;
}

/** reachedGoal says whether the result is of a round at its speed goal or faster. */
export function reachedGoal(r: RoundResult): boolean {
  const m = r.measures[0];
  return m?.kind === "speed" && m.mark !== undefined && short(m) === 0;
}

/** short is how far the measure is from the mode's mark, rounded up; 0 once it is reached or where there is none. */
export function short(m: Measure): number {
  return m.mark === undefined ? 0 : Math.max(0, Math.ceil(m.mark - m.value));
}
