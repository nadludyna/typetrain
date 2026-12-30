// How Learn's letters stand while a round is typed. The line under the text knows the round (Streak.svelte) and sets it;
// the row over the text shows it (Path.svelte).

import type { Mark } from "./learn";

class Marks {
  /** by letter; none before the first round has come: then the stats say it */
  now = $state.raw<Record<string, Mark>>({});
}

export const marks = new Marks();
