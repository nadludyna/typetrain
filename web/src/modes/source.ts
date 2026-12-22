// What every mode gives the typing screen: where its words come from and what
// happens at the end of a round. The typing screen knows no mode; a mode is
// one of these (learn.ts, practice.ts), named in the table of the modes (modes.ts).

import type { Round } from "../core/round";
import type { Mode } from "../core/state.svelte";
import type { RoundResult } from "./result";

/** A few words and the letter they lean on. */
export interface Piece {
  words: string[];
  focus?: string;
}

export interface Length {
  kind: "words" | "time";
  n: number;
}

/** A card the mode screen shows between rounds: a letter just opened, or the advice, given once, to change from Learn to
 * Practice (skilled) or from Practice to Learn (toLearn). */
export type Card = { show: "letter"; letter: string; finish: boolean } | { show: "skilled" } | { show: "toLearn" };

/** What a saved round leads to: what it did, and the card that is shown at once, before the next round, if there is one. */
interface RoundEnd {
  result: RoundResult;
  next: Card | null;
}

export interface Source {
  mode: Mode;
  length(): Length;
  /** The round ends at this many mistakes (Practice's difficulty), 0 for never. */
  maxMistakes: number;
  start(): Promise<Piece[]>;
  /** next is the words after portion k is typed; none when the round has all it needs. */
  next(k: number, r: Round): Promise<Piece[]>;
  /** finish saves the round. `here`: it is still the one on the screen; the save may outlast a change of mode or text. */
  finish(r: Round, here: () => boolean): Promise<RoundEnd>;
  /** holds: the round's numbers stay until Tab, or until the settings are opened, and a letter types nothing under them:
   * a key pressed as the round ends (a sprint's time up mid-word) would put them away unread. Without it the next
   * round's first key puts them away. */
  holds?: boolean;
}

/** lengthOf reads a length id: "words-30", "time-60". */
export function lengthOf(id: string): Length {
  const [kind, n] = id.split("-");
  return { kind: kind === "time" ? "time" : "words", n: Number(n) || 30 };
}
