import { app } from "../core/state.svelte";
import { refreshLearn } from "./learn";
import { refreshPractice } from "./practice";

/** refreshAll reads every mode's stats again after the data changed under the page (an import, a restart, a reset),
 * and has the round in front of you made again from them. */
export async function refreshAll() {
  await Promise.all([refreshLearn(), refreshPractice()]);
  app.replaced++;
}
