import { app } from "../core/state.svelte";
import { refreshLearn } from "./learn";
import { refreshPractice } from "./practice";

/** refreshStats reads every mode's stats again. The round on the screen stays. */
export const refreshStats = () => Promise.all([refreshLearn(), refreshPractice()]);

/** refreshAll reads the stats again and replaces the round of each mode whose data the user changed (an import, a
 * restart, a reset). `erased` is what is gone: with Learn's progress the letter picked in it goes too, in the same step
 * as `replaced`, so the text changes once; a restart of Learn alone leaves Practice's round. */
export async function refreshAll(erased?: "learn" | "all") {
  try {
    await refreshStats();
    app.replaced.learn++;
    if (erased !== "learn") app.replaced.practice++;
  } finally {
    if (erased) app.setPick("");
  }
}
