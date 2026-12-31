// What the line under the text knows of the round and the row over the text shows: how Learn's letters stand (Tempo.svelte,
// Path.svelte), and the news of a round of Reinforce (Pace.svelte, Level.svelte).

import { keep, kept } from "../core/stored";
import type { Mark } from "./learn";
import type { News } from "./result";

/** Aim is what the words of the round on the screen were chosen for. */
export interface Aim {
  letter: string;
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
  news = $state.raw<News | null>(null);
  /** how full the level of Reinforce is, in %; null before its line has come */
  fill = $state.raw<number | null>(null);
  /** the level of Reinforce that the last round passed; null once the next round is under way */
  passed = $state.raw<number | null>(null);
}

export const marks = new Marks();
