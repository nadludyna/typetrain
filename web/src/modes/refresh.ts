import { app } from "../core/state.svelte";
import { refreshLearn } from "./learn";
import { refreshPractice } from "./practice";

/** refreshStats reads every mode's stats again. The round on the screen stays. */
export const refreshStats = () => Promise.all([refreshLearn(), refreshPractice()]);

/** refreshAll reads the stats again and replaces the round on the screen, after the user changed the data (an import, a
 * restart, a reset). `erased`: Learn's progress is gone, and the letter picked in it goes too, in the same step as
 * `replaced`, so the text changes once. */
export async function refreshAll(erased = false) {
  try {
    await refreshStats();
    app.replaced++;
  } finally {
    if (erased) app.setPick("");
  }
}
