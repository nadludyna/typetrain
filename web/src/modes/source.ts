// What every mode gives the typing screen: where its words come from and what
// happens at the end of a round. The typing screen knows no mode; a mode is
// one of these (learn.ts, reinforce.ts), picked in screens/ModeScreen.svelte.

import type { Round } from "../core/round";
import type { Mode } from "../core/state.svelte";
import type { RoundResult } from "./result";

/** A few words and the letter they lean on. */
export interface Piece {
  words: string[];
  focus?: string;
  /** why each word came, "" for one that came by itself: "pair:th" for a weak pair it holds */
  why?: string[];
}

export interface Length {
  kind: "words" | "time";
  n: number;
}

/** A card the mode screen shows between rounds: a letter just opened, or, once, word that Learn has nothing to teach. */
export type Card = { show: "letter"; letter: string; finish: boolean } | { show: "skilled" } | { show: "toLearn" };

/**
 * What the end of a round leads to: a card, or the result where the text
 * stands, which the next round's first letter takes away, then the card that
 * follows it, if any; or nothing, straight on to the next round.
 */
type After = Card | { show: "strip"; result: RoundResult; next: Card | null } | null;

export interface Source {
  mode: Mode;
  length(): Length;
  /** The round ends at this many mistakes (Reinforce's difficulty), 0 for never. */
  maxMistakes: number;
  start(): Promise<Piece[]>;
  /** next is the words after portion k is typed; none when the round has all it needs. */
  next(k: number, r: Round): Promise<Piece[]>;
  finish(r: Round): Promise<After>;
  /** holds: the round's result stays until Tab, and a letter types nothing under it: a key pressed as the round ends
   * (a sprint's time up mid-word) would put it away unread. Without it the next round's first key puts it away. */
  holds?: boolean;
  /** A round against the time whose length is a choice (a sprint): the seconds to choose from, and the choosing. */
  seconds?: { options: number[]; pick(n: number): void };
}

/** lengthOf reads a length id: "words-30", "time-60". */
export function lengthOf(id: string): Length {
  const [kind, n] = id.split("-");
  return { kind: kind === "time" ? "time" : "words", n: Number(n) || 30 };
}
