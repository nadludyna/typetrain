// When a round stands still. The server already counts a gap longer than two
// seconds as a rest, not typing (engine.MaxIntervalMs),
// so the clock stops there too. A longer stillness means the person has
// stepped away: the page asks whether they are still there.

export const QUIET_AFTER_MS = 2000;
export const AWAY_AFTER_MS = 8000;

/** Pause: typing (""), a quiet pause, or away from the keys. */
export type Pause = "" | "quiet" | "away";

/** pauseAfter is the pause after still ms without a key. */
export function pauseAfter(still: number): Pause {
  if (still >= AWAY_AFTER_MS) return "away";
  if (still >= QUIET_AFTER_MS) return "quiet";
  return "";
}
