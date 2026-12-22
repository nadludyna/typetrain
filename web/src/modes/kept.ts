// A round left unfinished when its mode's screen closes (another mode
// opened) waits here, paused, with the source that gives it its words, and
// comes back as it was when the mode opens again. Only in the page's memory:
// a reload starts a fresh round, as it always did.

import type { Mark, Round } from "../core/round";
import type { Source } from "./source";

/** Kept is a round and what its screen showed of it. */
export interface Kept {
  source: Source;
  round: Round;
  chars: string[];
  marks: Mark[];
  extras: Record<number, string[]>;
  cols: number;
  starts: number[];
  pos: number;
  typed: number;
  left: number;
  missed: number; // the portion whose next words were on their way or did not come, -1 for none
  letters: Record<string, [number, number]>;
}

const rounds = new Map<string, Kept>();
const sources = new Map<string, { choice: string; source: Source }>();

/** sourceOf is the mode's source for these choices: the one a kept round of the mode reads from, while the choices
 * stay the same. Other choices make a new source, and a round kept from the old one is let go. */
export function sourceOf(mode: string, choice: string, make: () => Source): Source {
  const had = sources.get(mode);
  if (had && had.choice === choice) return had.source;
  const source = make();
  sources.set(mode, { choice, source });
  rounds.delete(mode);
  return source;
}

/** stash keeps a round of its source's mode until the mode opens again. */
export function stash(k: Kept) {
  rounds.set(k.source.mode, k);
}

/** unstash takes back the round kept for this source, if one is. */
export function unstash(source: Source): Kept | undefined {
  const k = rounds.get(source.mode);
  rounds.delete(source.mode);
  return k?.source === source ? k : undefined;
}
