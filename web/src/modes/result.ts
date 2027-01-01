// What a finished round did. It stands in the place of the text until the typist goes on (Result.svelte).

import type { Round } from "../core/api-types";
import type { Flaw, Pace } from "../core/round";
import type { Card } from "./source";

/** What the line under the text shows of a round: the one being typed, or the last one until the next is there. */
export interface Live {
  /** null before the round has a word */
  numbers: { wpm: number; accuracy: number } | null;
  /** how fast each word typed so far was */
  paces: Pace[];
  /** how many words the round has */
  slots: number;
  /** false for the last round */
  typing: boolean;
  /** how far the round is: words typed of all */
  count: string;
}

/** What every mode's line under the text gets. */
export interface LineProps {
  live: Live;
  /** what the round waits for: a save, or words on their way; "" for nothing */
  waits: string;
}

export interface RoundResult {
  round: Pick<Round, "wpm" | "accuracy">;
  /** the words that had a mistake */
  flaws: Flaw[][];
  /** what the round got: a letter, a level, or whether there were mistakes */
  title: string;
  /** a few words under it */
  note?: string;
  /** what comes next */
  next: string;
  /** a card in place of all this */
  card: Card | null;
}
