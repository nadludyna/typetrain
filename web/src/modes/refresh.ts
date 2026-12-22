import { app } from "../core/state.svelte";
import { refreshLearn } from "./learn";
import { refreshPractice } from "./practice";

/** refreshAll reads every mode's stats again after the data changed under the page (an import, a restart, a reset),
 * and has the round in front of you made again from them. `erased`: Learn's progress is gone, and the letter picked in it
 * goes too, in the same step as `replaced`, so the text changes once. */
export async function refreshAll(erased = false) {
  try {
    await Promise.all([refreshLearn(), refreshPractice()]);
    app.replaced++;
  } finally {
    if (erased) app.setPick("");
  }
}
