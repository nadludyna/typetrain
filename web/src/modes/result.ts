// What a finished round did. Its numbers stay under the text until the next round is begun.

import type { Round, Sample } from "../core/api-types";
import type { Pace } from "../core/round";

/** What a round changed. */
export type Change =
  | { kind: "back"; words: number } // Practice's word level went down; the next one up is a card (NewWords.svelte)
  | { kind: "lost"; misses?: number } // a check of Learn that opened no letter: out of lives, or too slow
  | { kind: "mastered"; letter: string } // a round of Learn filled the key of the letter it was about
  | { kind: "held"; seconds: number } // a chase of Practice: how long the other caret took to catch the typist
  | { kind: "goal"; from?: number; to: number }; // without `from`: the one the first rounds have measured

/** What the line under the text shows of a round: the one being typed, or the last one until the next is begun. */
export interface Live {
  /** null before the round has a word */
  numbers: { wpm: number; accuracy: number } | null;
  paces: Pace[];
  /** how many paces the round will have */
  slots: number;
  /** false for the last round */
  typing: boolean;
  /** how far the round is: words typed of all, or the seconds left */
  count: string;
  /** the last round was faster than every one before it */
  best: boolean;
  /** the speed goal, wpm; none in a mode without one, or before it is measured */
  goal?: number;
  /** the mode's last rounds, newest first */
  history: Round[];
  /** the presses of the round so far */
  samples: () => Sample[];
  /** the accuracy of the round so far, with the word being typed */
  accuracy: () => number;
}

/** What every mode's line under the text gets. */
export interface LineProps {
  live: Live;
  /** what the last round changed, or what the round waits for */
  news: News | null;
}

/** What a round changed, in words. */
export interface News {
  text: string;
  /** good news, in the accent */
  good?: boolean;
  /** not about the last round: the round on the screen waits for this */
  waits?: boolean;
}

export interface RoundResult {
  round: Pick<Round, "wpm" | "accuracy">;
  /** it was faster than every round before it */
  best?: boolean;
  /** the one that matters most first */
  changes: Change[];
}

/** msPerKey is how long a key takes at a speed, on average: five keys a word, 60 000 ms a minute. */
export const msPerKey = (wpm: number) => 12000 / wpm;

/** What the typist does lately is the mean of this many rounds: one round says little. */
export const LATELY = 10;

export const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

/** latest is the mean of one number over the newest n rounds of a history; 0 with no rounds. */
export function latest(history: Round[], n: number, of: (r: Round) => number): number {
  return history.length ? mean(history.slice(0, n).map(of)) : 0;
}
