import { get } from "../core/api";
import type { LearnStats, PracticeStats } from "../core/api-types";
import { app } from "../core/state.svelte";
import { keep } from "../core/stored";
import { statsOf } from "../core/today";

/** refreshStats reads the stats of both modes again, as a round of either trains the letters of both. The round on the
 * screen stays. When one of the two answers does not come it fails, with the other one on the page all the same. */
export async function refreshStats() {
  const [learn, practice] = await Promise.allSettled([
    get<LearnStats>(statsOf("learn")),
    get<PracticeStats>(statsOf("practice")),
  ]);
  if (learn.status === "fulfilled") app.learn = learn.value;
  if (practice.status === "fulfilled") app.practice = practice.value;
  for (const answer of [learn, practice]) if (answer.status === "rejected") throw answer.reason;
}

/** refreshAll reads the stats again and replaces the round of each mode whose data the user changed (an import, a
 * reset). `erased` is what is gone: with Learn's progress the letter picked in it goes too, in the same step as
 * `replaced`, so the text changes once; a reset of Learn alone leaves Practice's round, and one of all begins Basics
 * again, which only the browser keeps, with the records of its games. What a replaced round leant on goes with it: the
 * next one names its own. */
export async function refreshAll(erased?: "learn" | "all") {
  try {
    await refreshStats();
    app.replaced.learn++;
    app.leans.learn = { focus: erased ? "" : app.learnPick, pairs: [] };
    if (erased === "learn") return;
    app.replaced.practice++;
    app.leans.practice = { focus: "", pairs: [] };
  } finally {
    if (erased) {
      app.setPick("");
      app.resetStreak();
    }
    if (erased === "all") {
      keep("basics", null);
      keep("games", null);
      app.replaced.basics++;
    }
  }
}
