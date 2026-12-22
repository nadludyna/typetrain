// How a round reads on the page: the name and the unit of each of its numbers, and what it changed in words. A round is
// not set against the one before it: a round's speed wanders by itself from one to the next, so an arrow against one
// round mostly says that wander. The rounds' way is in the stats.

import { T } from "../core/texts.svelte";
import type { Change, MeasureKind } from "./result";

export const MEASURE: Record<MeasureKind, { label: () => string; unit: () => string }> = {
  accuracy: { label: () => T.result.accuracy, unit: () => "%" },
  speed: { label: () => T.result.speed, unit: () => T.live.wpm },
  steadiness: { label: () => T.result.steadiness, unit: () => "%" },
};

/** changeText is one change the round made. */
export function changeText(c: Change): string {
  switch (c.kind) {
    case "level":
      return c.up ? T.result.levelUp(T.words(c.words)) : T.result.levelDown(T.words(c.words));
    case "goal":
      return T.result.goalUp(c.from, c.to);
    case "struck":
      return T.result.struck;
    case "passed":
      return T.result.passed;
    case "measuring":
      return T.result.measuring(c.n, c.of);
    case "closer":
      return T.result.closer(c.left, T.words(c.words));
  }
}
