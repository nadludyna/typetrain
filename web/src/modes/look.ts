// How a round's result reads on the page: each measure's name, colour and
// unit, its change against the rounds before, and each change the round made
// as words in their colour, on the result (Result.svelte).

import type { Move } from "../core/api-types";
import { T } from "../core/texts.svelte";
import { best, type Change, delta, type Measure, type MeasureKind } from "./result";

export const MEASURE: Record<MeasureKind, { color: string; label: () => string; unit: () => string }> = {
  accuracy: { color: "text-good-text", label: () => T.result.accuracy, unit: () => "%" },
  speed: { color: "text-accent-text", label: () => T.result.speed, unit: () => T.live.wpm },
  steadiness: { color: "text-steady", label: () => T.result.steadiness, unit: () => "%" },
};

export interface Chip {
  text: string;
  tone: string;
}

const TONE = {
  up: "text-good-text",
  down: "text-bad",
  flat: "text-sub",
  gold: "text-accent-text",
  steady: "text-steady",
};

export interface Mark {
  text: string;
  color: string;
}

/** deltaMark is a measure against the round before it: which way and by how much; null for a first round or no change. */
export function deltaMark(m: Measure): Mark | null {
  const d = delta(m);
  if (!d) return null;
  return { text: `${d > 0 ? "▲" : "▼"}${Math.abs(d)}`, color: d > 0 ? "text-good-text" : "text-bad" };
}

/** bestChip marks a round that beat every round before it that the result compares it with; null for any other. */
export function bestChip(m: Measure): Chip | null {
  const n = best(m);
  return n === null ? null : { text: T.result.best(n + 1), tone: TONE.gold };
}

/** changeChip is one change the round made; a level going down is quiet, not red: it follows the rounds. */
export function changeChip(c: Change): Chip {
  switch (c.kind) {
    case "letter":
      return { text: T.result.letter(c.letter), tone: TONE.steady };
    case "level":
      return { text: c.up ? T.result.levelUp(c.words) : T.result.levelDown(c.words), tone: c.up ? TONE.up : TONE.flat };
    case "goal":
      return { text: T.result.goalUp(c.from, c.to), tone: TONE.gold };
    case "struck":
      return { text: T.result.struck, tone: TONE.down };
    case "passed":
      return { text: T.result.passed(T.difficulty[c.difficulty]), tone: TONE.up };
    case "measuring":
      return { text: T.result.measuring(c.n, c.of), tone: TONE.flat };
  }
}

/** pairMark is a weak pair's time in the round against its time before: down is faster, and good; null for no change. */
export function pairMark(m: Move): Mark | null {
  const d = Math.round(m.now) - Math.round(m.was);
  if (!d) return null;
  return { text: `${d < 0 ? "▼" : "▲"}${Math.abs(d)}`, color: d < 0 ? "text-good-text" : "text-bad" };
}
