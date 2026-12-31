// What every mode gives the typing screen: where its words come from and what
// happens at the end of a round. The typing screen knows no mode; a mode is
// one of these (learn.ts, practice.ts), named in the table of the modes (modes.ts).

import type { Portions } from "../core/api-types";
import type { Round } from "../core/round";
import type { Mode } from "../core/state.svelte";
import type { RoundResult } from "./result";

/** A card the mode screen shows between rounds: every letter mastered. */
export type Card = "finish";

export interface Source {
  mode: Mode;
  /** words is how many words a round has; those that come back after a mistake are not counted. */
  words(): number;
  /** start is a new round: its first words, a few at a time, and what it leans on. */
  start(): Promise<Portions>;
  /** next is more words of the round; none when it has all of them. */
  next(r: Round): Promise<string[][]>;
  /** finish saves the round and says what it did. */
  finish(r: Round): Promise<RoundResult>;
  /** lit is the colour of each letter typed so far that is the one the round is about, "" for the others. */
  lit?(r: Round): string[];
  /** aim is the letter the round is about, and its colour in the text to come; null for none. */
  aim?(): { letter: string; ink: string } | null;
}
