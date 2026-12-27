// What a finished round did. Its numbers stand over the next round's text until that one is begun, what it changed is
// on the keys and in the settings of a round (landed.svelte.ts). The round itself, word by word, is in the stats.

import type { Move, Round } from "../core/api-types";

export type MeasureKind = "accuracy" | "speed" | "steadiness";

type Numbers = Pick<Round, "wpm" | "accuracy" | "consistency">;
/** VALUE reads a number of a round; null in a round too short to have it. */
export const VALUE: Record<MeasureKind, (r: Numbers) => number | null> = {
  accuracy: (r) => r.accuracy,
  speed: (r) => r.wpm || null,
  steadiness: (r) => r.consistency ?? null,
};

/** What a round changed. */
export type Change =
  | { kind: "back"; words: number } // Practice's word level went down; the next one up is a card (NewWords.svelte)
  | { kind: "goal"; from?: number; to: number } // without `from`: the one the first rounds have measured
  | { kind: "struck"; typed: string; want: string; word: string } // its difficulty's mistake limit ended it: the last mistake
  | { kind: "passed" } // it ran its length under that limit
  | { kind: "measuring"; n: number; of: number } // Practice's first rounds, which set the goal where the typist is
  | { kind: "closer"; left: number; of: number; words: number } // it counts toward the next word level
  | { kind: "inaccurate"; need: number; words: number } // its mistakes kept it from that
  | { kind: "over"; left: number; words: number }; // it was so slow that the count begins again

/** What a round changed, in words. */
export interface News {
  text: string;
  tone?: "good" | "bad";
}

export interface RoundResult {
  /** as the server keeps them, so the stats show the same ones */
  round: Numbers;
  /** it was faster than every round before it */
  best?: boolean;
  /** the one that matters most first */
  changes: Change[];
  pairs: Move[]; // the slow pairs a Practice round brought more of, with what each cost before it and in it
  /** letters: Learn's letters whose mastery the round changed, in the order they open, with the change in % */
  letters?: { char: string; d: number }[];
}

/** msPerKey is how long a key takes at a speed, on average: five keys a word, 60 000 ms a minute. */
export const msPerKey = (wpm: number) => 12000 / wpm;

/** signed is a change as it is written on a key and in the stats. */
export const signed = (d: number) => (d > 0 ? `+${d}` : `−${-d}`);

/** What the typist does lately is the mean of this many rounds: one round says little. */
export const LATELY = 10;

export const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

/** latest is the mean of one number over the newest n rounds of a history; 0 with no rounds. */
export function latest(history: Round[], n: number, of: (r: Round) => number): number {
  return history.length ? mean(history.slice(0, n).map(of)) : 0;
}
