// Keys, the last exercise of Basics: single letters until each is found without help. It chooses the letters by how the
// typist does: one that took help comes back in the next round, one found as often as it needs is done. The play is in
// screens/Basics.svelte.

import { LETTERS, type Rand, shuffled } from "./letters";

/** need is in how many rounds a letter has to be found without help: three in the first lap of Basics, one in a later lap.
 * Only its first press in a round counts: once more after a while says more than three times in a row. */
export const need = (laps: number) => (laps ? 1 : 3);
/** LINE is the keys of a round. */
export const LINE = 12;

/** Found is in how many rounds each letter was found without help, up to what it needs. Nothing that is typed takes it back. */
export type Found = Readonly<Record<string, number>>;

/** The letters in the order they come in: the home row from the bumps out, the row over it, the one under it. */
const ORDER = [..."fjdkslapghrueiwoqtyvmcnxbz"];

export const foundOf = (found: Found, ch: string) => found[ch] ?? 0;
/** full is how many letters need no more. */
export const full = (found: Found, times: number) => [...LETTERS].filter((ch) => foundOf(found, ch) >= times).length;
/** share is how much of all the letters is found, 0 to 1. */
export const share = (found: Found, times: number) =>
  [...LETTERS].reduce((sum, ch) => sum + Math.min(foundOf(found, ch), times), 0) / (times * LETTERS.length);

/** foundFrom reads what the browser kept. */
export function foundFrom(kept: unknown): Found {
  const has = new Map<string, unknown>(typeof kept === "object" && kept ? Object.entries(kept) : []);
  const out: Record<string, number> = {};
  for (const ch of LETTERS) {
    const n = has.get(ch);
    if (typeof n === "number" && Number.isInteger(n) && n > 0) out[ch] = n;
  }
  return out;
}

/** round is the next keys to press. again is the letters that took help in the last round. */
export function round(found: Found, times: number, again: readonly string[], rand: Rand): string {
  const late = ORDER.filter((ch) => again.includes(ch));
  const open = ORDER.filter((ch) => !late.includes(ch) && foundOf(found, ch) < times);
  const begun = open.filter((ch) => foundOf(found, ch) > 0);
  const fresh = open.filter((ch) => foundOf(found, ch) === 0);
  const keys = new Map<string, number>();
  let left = LINE;
  const add = (ch: string, n: number) => {
    const more = Math.min(n, left);
    if (more) keys.set(ch, more);
    left -= more;
  };
  for (const ch of late) add(ch, 2);
  for (const ch of begun) add(ch, 1);
  for (const ch of fresh) add(ch, Math.min(2, times));
  // near the end few letters are left: the others come between them
  for (const ch of shuffled(ORDER, rand)) if (!keys.has(ch)) add(ch, 1);
  return apart(keys, rand);
}

/** apart is the letters in a random order, none twice in a row. */
function apart(times: Map<string, number>, rand: Rand): string {
  let out = "";
  for (let left = LINE; left > 0; left--) {
    const ready = shuffled(times.keys(), rand).filter((ch) => times.get(ch) && !out.endsWith(ch));
    // one that fills more than half of the places left has to come now
    const pick = ready.find((ch) => 2 * (times.get(ch) ?? 0) > left) ?? ready[0];
    if (!pick) break;
    times.set(pick, (times.get(pick) ?? 0) - 1);
    out += pick;
  }
  return out;
}
