// How Learn's letters stand while a round is typed. The line under the text knows the round (Tempo.svelte) and sets it;
// the row over the text shows it (Path.svelte).

import { keep, kept } from "../core/stored";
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
  /** the letters the keyboard shows in a check: those that slipped in the last one, all of them once a second one is lost */
  hints = $state.raw<string[]>(kept("hints", []));

  setHints(letters: string[]) {
    this.hints = letters;
    keep("hints", letters);
  }
}

export const marks = new Marks();
