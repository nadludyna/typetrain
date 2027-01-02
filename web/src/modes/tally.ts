// What the end of a round shows of it (Result.svelte), the same for Learn and Reinforce.

import type { Letter, Round } from "../core/round";

/** How many colours there are from the slowest words to the fastest. */
export const STEPS = 5;

export interface TypedWord {
  letters: Letter[];
  missed: boolean;
  /** 0 where nothing in it was timed */
  wpm: number;
  /** 0 among the slowest words of the round, STEPS - 1 among the fastest */
  step: number;
}

export interface Tally {
  /** every word of the round, in the order of its text */
  words: TypedWord[];
  /** how many of them had a mistake */
  missed: number;
  /** how long it was typed */
  seconds: number;
}

export function tally(round: Round): Tally {
  const paces = round.paces();
  const speeds = paces.map(({ wpm }) => wpm).filter((wpm) => wpm > 0);
  const middle = Math.floor(STEPS / 2);
  /** the share of the words slower than this one; words as fast as each other have one colour */
  const step = (wpm: number) => {
    const slower = speeds.filter((other) => other < wpm).length;
    const same = speeds.filter((other) => other === wpm).length;
    return wpm ? Math.floor(((slower + (same - 1) / 2) / speeds.length) * STEPS) : middle;
  };
  const words = round.typedWords().map((letters, i) => {
    const wpm = paces[i]?.wpm ?? 0;
    return { letters, missed: letters.some(({ bad }) => bad), wpm, step: step(wpm) };
  });
  return {
    words,
    missed: words.filter(({ missed }) => missed).length,
    seconds: Math.round(round.lasted() / 1000),
  };
}
