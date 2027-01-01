// What a finished round did. It stands in the place of the text until the typist goes on (Result.svelte).

import type { Round } from "../core/api-types";
import type { Flaw, Pace } from "../core/round";
import { T } from "../core/texts.svelte";
import type { Card } from "./source";

/** What the line under the text shows of a round: the one being typed, or the last one until the next is there. */
export interface Live {
  /** null before the round has a word */
  numbers: { wpm: number; accuracy: number } | null;
  /** how fast each word typed so far was */
  paces: Pace[];
  /** how many words the round has */
  slots: number;
  /** false for the last round */
  typing: boolean;
  /** how far the round is: words typed of all */
  count: string;
}

/** What every mode's line under the text gets. */
export interface LineProps {
  live: Live;
  /** what the round waits for: a save, or words on their way; "" for nothing */
  waits: string;
}

export interface RoundResult {
  round: Pick<Round, "wpm" | "accuracy">;
  /** the words that had a mistake */
  flaws: Flaw[][];
  /** how many words it had */
  words: number;
  /** the letter it has finished, in words; "" for none */
  got: string;
  /** a level passed, and the one it opened: they take the place of the text */
  opened: { title: string; what: string } | null;
  /** what comes next */
  next: string;
  /** a card in place of all this */
  card: Card | null;
}

/** howOf is how the round went: its speed, if it has one (keys that came at once have none), and its words with no mistake. */
export function howOf({ round, flaws, words }: RoundResult): string {
  const pace = Math.round(round.wpm);
  const right = flaws.length ? T.result.right(words - flaws.length, words) : T.result.clean;
  return pace ? `${T.result.pace(pace)}, ${right}` : right;
}

/** What the typist does lately is the mean of this many rounds: one round says little. */
export const LATELY = 10;

export const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

/** latest is the mean of one number over the newest n rounds of a history; 0 with no rounds. */
export function latest(history: Round[], n: number, of: (r: Round) => number): number {
  return history.length ? mean(history.slice(0, n).map(of)) : 0;
}
