// How a round reads on the page: the rounding of its numbers, and what it changed in words. A round is not set against the
// one before it: a round's speed wanders by itself from one to the next, so an arrow against one round mostly says that
// wander.

import { fingerOf } from "../core/keys";
import { T } from "../core/texts.svelte";
import type { Change } from "./result";

/** whole is a speed or an accuracy without its fraction. A number short of a mark stays under it: 100 % is a round without
 * a mistake, and the accuracy a level asks for one that has reached it. What the computer's fractions take off a mean
 * (39.999999999999996) is not short of anything. */
export const whole = (value: number) => Math.floor(value + 1e-9);

/** changeText is one change the round made. */
export function changeText(c: Change): string {
  switch (c.kind) {
    case "back":
      return T.level.back(c.level);
    case "lost":
      return T.checkLost(c.letters);
    case "opened":
      return `${T.letter.newTitle}: ${c.letter.toUpperCase()}. ${T.letter.by(fingerOf(c.letter))}.`;
    case "mastered":
      return T.aim.done(c.letter);
  }
}
