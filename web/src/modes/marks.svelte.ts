// How Learn's letters stand while a round is typed. The line under the text knows the round (Tempo.svelte) and sets it;
// the row over the text shows it (Path.svelte).

import type { Mark } from "./learn";

/** Aim is what the words of the round on the screen were chosen for. */
export interface Aim {
  letter: string;
  /** why this letter, as the server says it: "new", "misses", "slow", or "" */
  why: string;
  /** the round is a check, and the letter is the one it opens */
  check: boolean;
}

class Marks {
  /** by letter; none before the first round has come: then the stats say it */
  now = $state.raw<Record<string, Mark>>({});
  /** null before the first words have come */
  aim = $state.raw<Aim | null>(null);
}

export const marks = new Marks();
