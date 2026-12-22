import { app } from "../core/state.svelte";
import { refreshLearn } from "./learn";
import { refreshPractice } from "./practice";

/** refreshStats reads every mode's stats again. The round on the screen stays. */
export const refreshStats = () => Promise.all([refreshLearn(), refreshPractice()]);

/** refreshAll reads the stats again and replaces the round on the screen, after the user changed the data (an import, a
 * restart, a reset). */
export async function refreshAll() {
  await refreshStats();
  app.replaced++;
}
