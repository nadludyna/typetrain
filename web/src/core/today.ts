// Today's practice, as the stats count it. Only the browser knows when the typist's day began, so the page asks for the
// rounds finished since then.

import { app, type Mode } from "./state.svelte";

/** midnight is when today began for the typist, in ms. */
const midnight = () => new Date().setHours(0, 0, 0, 0);

/** statsOf is the address of a mode's stats, today's rounds counted. */
export const statsOf = (mode: Mode) => `/api/${mode}/stats?since=${midnight()}`;

/** roundsToday is the number of rounds saved today, in every mode. Stats read on another day hold none of today: every
 * round reads them again. */
export function roundsToday(): number {
  const day = midnight();
  return [app.learn, app.practice].reduce((n, s) => n + (s?.history.since === day ? s.history.today : 0), 0);
}
