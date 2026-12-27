// How a round reads on the page: the name, the unit and the rounding of each of its numbers, and what it changed in
// words. A round is not set against the one before it: a round's speed wanders by itself from one to the next, so an
// arrow against one round mostly says that wander. The rounds' way is in the stats.

import { T } from "../core/texts.svelte";
import type { Change, MeasureKind } from "./result";

interface Measure {
  label: () => string;
  unit: () => string;
  /** the number without its fraction, as the page shows it */
  whole: (value: number) => number;
}
/** down leaves a number short of a mark under it: 100 % is a round without a mistake, and the goal's speed one that has
 * reached it. What the computer's fractions take off a mean (39.999999999999996) is not short of anything. */
const down = (value: number) => Math.floor(value + 1e-9);

export const MEASURE: Record<MeasureKind, Measure> = {
  accuracy: { label: () => T.result.accuracy, unit: () => "%", whole: down },
  speed: { label: () => T.result.speed, unit: () => T.live.wpm, whole: down },
  steadiness: { label: () => T.result.steadiness, unit: () => "%", whole: Math.round },
};

/** changeText is one change the round made. */
export function changeText(c: Change): string {
  switch (c.kind) {
    case "back":
      return T.result.levelDown(c.words);
    case "goal":
      return c.from ? T.result.goalUp(c.from, c.to) : T.result.goalSet(c.to);
    case "struck":
      return T.result.struck(c.typed, c.want, c.word);
    case "inaccurate":
      return T.result.inaccurate(c.need, c.words);
    case "over":
      return T.result.over(c.left, c.words);
    case "passed":
      return T.result.passed;
    case "measuring":
      return T.result.measuring(c.n, c.of);
    case "closer":
      return T.result.closer(c.left, c.words);
  }
}
