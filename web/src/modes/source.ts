// What every mode gives the typing screen: where its words come from and what
// happens at the end of a round. The typing screen knows no mode; a mode is
// one of these (learn.ts, practice.ts), named in the table of the modes (modes.ts).

import type { Portions } from "../core/api-types";
import type { Round } from "../core/round";
import type { Mode } from "../core/state.svelte";
import type { Said } from "./guide.svelte";
import type { RoundResult } from "./result";
import type { Stumble } from "./stumble";

/** A card the mode screen shows between rounds: every letter mastered. */
export type Card = "finish";

/** Words that come while the round is typed. */
export interface More {
  words: string[][];
  /** the server gave them just now, so it is not away; the planned words of a round are on the page already */
  served?: boolean;
  /** what the last of them was chosen for, if it was for a stumble in this round */
  stumble?: Stumble;
}

export interface Source {
  mode: Mode;
  /** words is how many words a round has; those that come back after a mistake are not counted. */
  words(): number;
  /** start is a new round: its first words, a few at a time, and what it leans on. */
  start(): Promise<Portions>;
  /** next is more words of the round; none when it has all of them. */
  next(r: Round): Promise<More>;
  /** hints is what the guide may say once so many words of the round are typed, the most important first. */
  hints(typed: number): Said[];
  /** finish saves the round and says what it did. */
  finish(r: Round): Promise<RoundResult>;
  /** aim is the letter the round is about, and its colours: in the text to come, and typed right at once; null for none. */
  aim?(): { letter: string; ink: string; lit: string } | null;
}
