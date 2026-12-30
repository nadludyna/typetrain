import { get } from "../core/api";
import type { FreeStats, LearnStats, PracticeStats } from "../core/api-types";
import { app } from "../core/state.svelte";
import { keep } from "../core/stored";
import { statsOf } from "../core/today";

/** refreshStats reads the stats of every mode again, as a round of Learn or Practice trains the letters of both. The
 * round on the screen stays. When one of the answers does not come it fails, with the others on the page all the same. */
export async function refreshStats() {
  const [learn, practice, free] = await Promise.allSettled([
    get<LearnStats>(statsOf("learn")),
    get<PracticeStats>(statsOf("practice")),
    get<FreeStats>(statsOf("free")),
  ]);
  if (learn.status === "fulfilled") app.learn = learn.value;
  if (practice.status === "fulfilled") app.practice = practice.value;
  if (free.status === "fulfilled") app.free = free.value;
  for (const answer of [learn, practice, free]) if (answer.status === "rejected") throw answer.reason;
}

/** refreshAll reads the stats again and replaces the round of each mode whose data the user changed (an import, a
 * reset). `erased` is what is gone: a reset of Learn alone leaves the rounds of the others, and one of all begins Basics
 * again, which only the browser keeps. */
export async function refreshAll(erased?: "learn" | "all") {
  try {
    await refreshStats();
    app.replaced.learn++;
    if (erased === "learn") return;
    app.replaced.practice++;
    app.replaced.free++;
  } finally {
    if (erased === "all") {
      keep("basics", null);
      keep("games", null); // the records of the mini-games that older versions had
      app.replaced.basics++;
    }
  }
}
