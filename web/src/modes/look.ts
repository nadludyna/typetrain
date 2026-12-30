// How a round reads on the page: the rounding of its numbers, and what it changed in words. A round is not set against the
// one before it: a round's speed wanders by itself from one to the next, so an arrow against one round mostly says that
// wander.

import { T } from "../core/texts.svelte";
import type { Change } from "./result";

/** whole is a speed or an accuracy without its fraction. A number short of a mark stays under it: 100 % is a round without
 * a mistake, and the goal's speed one that has reached it. What the computer's fractions take off a mean
 * (39.999999999999996) is not short of anything. */
export const whole = (value: number) => Math.floor(value + 1e-9);

/** changeText is one change the round made. */
export function changeText(c: Change): string {
  switch (c.kind) {
    case "back":
      return T.result.levelDown(c.words);
    case "lost":
      return T.check.lost(c.misses ? T.letter.missed(c.misses) : T.check.slow);
    case "aim":
      return T.aim.went(c.letter, c.how);
    case "held":
      return T.chase.held(c.seconds);
    case "goal":
      return c.from ? T.result.goalUp(c.from, c.to) : T.result.goalSet(c.to);
  }
}
