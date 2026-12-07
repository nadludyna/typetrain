// Today's practice, as the stats count it.

import type { Round } from "./api-types";
import { app } from "./state.svelte";

/** roundsToday is the number of rounds saved today, in every mode. */
export function roundsToday(): number {
  const day = new Date().toDateString();
  const rounds: Round[] = [app.learn, app.reinforce].flatMap((s) => s?.history.rounds ?? []);
  return rounds.filter((r) => new Date(r.finishedAt).toDateString() === day).length;
}
