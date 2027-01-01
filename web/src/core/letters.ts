// The letters, and chance.

export const LETTERS = "abcdefghijklmnopqrstuvwxyz";

/** Rand is Math.random, or a repeatable one in the tests. */
export type Rand = () => number;

/** shuffled gives the items in a random order. */
export function shuffled<T>(xs: Iterable<T>, rand: Rand): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1)) % (i + 1);
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}
