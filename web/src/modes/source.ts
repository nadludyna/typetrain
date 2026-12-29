// What every mode gives the typing screen: where its words come from and what
// happens at the end of a round. The typing screen knows no mode; a mode is
// one of these (learn.ts, practice.ts), named in the table of the modes (modes.ts).

import type { Portions } from "../core/api-types";
import type { Round } from "../core/round";
import type { Mode } from "../core/state.svelte";
import type { RoundResult } from "./result";

export interface Length {
  kind: "words" | "time";
  n: number;
}

/** A card the mode screen shows between rounds: the end of a lesson of Learn, with the letters the next one waited for
 * before it, or the letter it opened; every letter open, a word level just reached, or the advice, given once, to change from Learn to Practice (skilled) or from
 * Practice to Learn (toLearn). */
export type Card =
  | { show: "lesson"; accuracy: number; before: string[] }
  | { show: "opened"; letter: string /** the advice to go on to Reinforce comes after it */; skilled: boolean }
  | { show: "finish" }
  | { show: "words"; level: number }
  | { show: "skilled" }
  | { show: "toLearn" };

/** What a saved round leads to: what it did, for the line under the next text, and the card that is shown at once, before
 * the next round, if there is one. */
interface RoundEnd {
  /** null where the card says it all */
  result: RoundResult | null;
  next: Card | null;
}

export interface Source {
  mode: Mode;
  length(): Length;
  /** start is a new round: its first words, a few at a time, and what it leans on. */
  start(): Promise<Portions>;
  /** next is the words after portion k is typed; none when the round has all it needs. */
  next(k: number, r: Round): Promise<string[][]>;
  /** finish saves the round. `here`: it is still the one on the screen; the save may outlast a change of mode or text. */
  finish(r: Round, here: () => boolean): Promise<RoundEnd>;
  /** holds: the round may end in the middle of typing (a sprint's time), so its last keys must not put its
   * numbers away unread: the next round begins with the first letter after a short pause, or with the first three of its
   * text, not with any letter. */
  holds?: boolean;
}

/** lengthId is a length as the server keeps it: "words-30", "time-60". */
export const lengthId = ({ kind, n }: Length) => `${kind}-${n}`;

/** lengthOf reads such an id. */
export function lengthOf(id: string): Length {
  const [kind, n] = id.split("-");
  return { kind: kind === "time" ? "time" : "words", n: Number(n) || 30 };
}
