// How the numbers of a round read on the page.

/** whole is a speed or an accuracy without its fraction. A number short of a mark stays under it: 100 % is a round without
 * a mistake, and the accuracy a level asks for one that has reached it. What the computer's fractions take off a mean
 * (39.999999999999996) is not short of anything. */
export const whole = (value: number) => Math.floor(value + 1e-9);
