// What every mode gives the typing screen: where its words come from and what
// happens at the end of a round. The typing screen knows no mode; a mode is
// one of these (learn.ts, practice.ts), named in the table of the modes (modes.ts).

import type { Portions } from "../core/api-types";
import type { Round } from "../core/round";
import type { Mode } from "../core/state.svelte";
import type { RoundResult } from "./result";

export interface Length {
  /** a chase has no length of its own: n is the seconds of the longest one so far, 0 for none */
  kind: "words" | "time" | "chase";
  n: number;
}

/** A card the mode screen shows between rounds: the letter a round of Learn opened; every letter mastered, a word level
 * just reached, or the advice, given once, to change from Learn to Practice (skilled) or from Practice to Learn
 * (toLearn). */
export type Card =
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

/** Another caret goes along the text by itself from the first key on, and may end the round. */
export interface Race {
  /** at is the character it is at, so long into the round (ms), after so many misses; under 0 it is not there yet */
  at(ms: number, misses: number): number;
  /** it comes from behind and takes the text it has passed: the round is over when it catches the typist. Else it is over
   * when that caret is at the end of the text */
  chases?: boolean;
}

export interface Source {
  mode: Mode;
  length(): Length;
  /** start is a new round: its first words, a few at a time, and what it leans on. */
  start(): Promise<Portions>;
  /** next is the words after portion k is typed; none when the round has all it needs. */
  next(k: number, r: Round): Promise<string[][]>;
  /** finish saves the round. `here`: it is still the one on the screen; the save may outlast a change of mode or text.
   * `seconds`: how long its clock ran, also after its last key. */
  finish(r: Round, here: () => boolean, seconds: number): Promise<RoundEnd>;
  /** enough: the round is over before its last word. Asked after every press; `word`: it ended a word. */
  enough?(r: Round, word: boolean): boolean;
  /** goal is the speed, in wpm, that lights a word typed at it; none where words are not for speed. */
  goal?(): number | undefined;
  /** lit is the colour of each letter typed so far that did its work, "" for none; for a mode that counts letters, not words. */
  lit?(r: Round): string[];
  /** race is the other caret of the round, null for none. */
  race?(): Race | null;
  /** holds: the round may end in the middle of typing (a sprint's time, Learn's letters mastered), so its last keys must
   * not put its numbers away unread: the next round begins with the first letter after a short pause, or with the first
   * three of its text, not with any letter. "cut": only where it ended before its text did, as whoever typed the last
   * word knows that it was the last. */
  holds?: "always" | "cut";
}

/** lengthId is a length as the server keeps it: "words-30", "time-60". */
export const lengthId = ({ kind, n }: Length) => `${kind}-${n}`;

/** lengthOf reads such an id. */
export function lengthOf(id: string): Length {
  const [kind, n] = id.split("-");
  return { kind: kind === "time" ? "time" : "words", n: Number(n) || 30 };
}
