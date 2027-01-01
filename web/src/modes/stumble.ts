// A stumble: the place in the word just typed where the hand lost its way, by a wrong letter or a long wait.

import type { Round } from "../core/round";

/** The letters stumbled on, a pair or a word's first letter alone, and where in the text they begin. */
export interface Stumble {
  letters: string;
  at: number;
}

const SLOW = 1.8; // a press is slow from so many times the round's usual one
const KNOWN = 12; // presses the usual one is read from: with fewer, only a wrong letter is a stumble

/** usual is the median time of the letters typed right, 0 while there are too few. */
function usual(r: Round) {
  const times: number[] = [];
  for (const s of r.samples) if (s && s.char !== " " && s.ms > 0 && !s.errors) times.push(s.ms);
  return times.length < KNOWN ? 0 : (times.sort((a, b) => a - b)[times.length >> 1] ?? 0);
}

/** stumbleOf finds the stumble in the last word finished: its first wrong letter or, in a word without one, its slowest
 * letter if that one is slow. The wait before a word is for reading it, so its first letter is never slow. */
export function stumbleOf(r: Round): Stumble | null {
  const end = r.wordStart(r.pos) - 1;
  if (end <= 0) return null;
  const start = r.wordStart(end);
  let at = -1;
  let most = usual(r) * SLOW || Number.POSITIVE_INFINITY;
  for (let i = start; i < end; i++) {
    const s = r.samples[i];
    if (s?.errors) {
      at = i;
      break; // what comes after a mistake is slow because of it
    }
    if (s && i > start && s.ms >= most) {
      at = i;
      most = s.ms;
    }
  }
  if (at < 0) return null;
  const from = Math.max(start, at - 1);
  return { letters: r.text.slice(from, at + 1), at: from };
}
