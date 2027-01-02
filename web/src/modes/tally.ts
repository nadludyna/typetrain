// What the end of a round says of it in numbers and words (Result.svelte), the same for Learn and Reinforce.

import type { Flaw, Pace, Round } from "../core/round";

/** How many words stand under "slowest" and "fastest". */
const FEW = 3;
const SHORT = 4; // letters: under so many, two keys pressed at once make a word the fastest of all

export interface Tally {
  /** the words that had a mistake */
  flaws: Flaw[][];
  /** how long it was typed */
  seconds: number;
  /** of the words with no mistake, the slowest first */
  slowest: Pace[];
  /** the fastest first, none of them among the slowest */
  fastest: Pace[];
}

export function tally(round: Round): Tally {
  const seen = new Set<string>();
  const words = round
    .paces()
    .filter(({ word, wpm, clean, retried }) => clean && !retried && wpm > 0 && !seen.has(word) && seen.add(word))
    .sort((a, b) => a.wpm - b.wpm);
  const slowest = words.slice(0, FEW);
  return {
    flaws: round.flaws(),
    seconds: Math.round(round.lasted() / 1000),
    slowest,
    fastest: words
      .slice(FEW)
      .filter(({ word }) => word.length >= SHORT)
      .reverse()
      .slice(0, FEW),
  };
}
