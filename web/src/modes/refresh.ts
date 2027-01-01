import { type Erase, get } from "../core/api";
import type { LearnStats, PracticeStats } from "../core/api-types";
import { app, type Mode } from "../core/state.svelte";
import { keep } from "../core/stored";
import { statsOf } from "../core/today";
import { forget, prepare } from "./letters";
import { marks } from "./marks.svelte";

const MODES: Mode[] = ["learn", "practice"];

/** refreshStats reads the stats of both modes again, as a round of either trains the letters of both. The round on the
 * screen stays. When one of the two answers does not come it fails, with the other one on the page all the same.
 * With them there, the next round of each mode is prepared, but for the mode on the screen, which has its text: `over` says
 * that it was typed to its end. */
export async function refreshStats(over = false) {
  forget();
  const [learn, practice] = await Promise.allSettled([
    get<LearnStats>(statsOf("learn")),
    get<PracticeStats>(statsOf("practice")),
  ]);
  if (learn.status === "fulfilled") app.learn = learn.value;
  if (practice.status === "fulfilled") app.practice = practice.value;
  for (const answer of [learn, practice]) if (answer.status === "rejected") throw answer.reason;
  for (const mode of MODES) if (over || mode !== app.screen) prepare(mode);
}

/** refreshAll reads the stats again and replaces the round of each mode whose data a reset erased. `erased` is what is
 * gone: a reset of one mode leaves the round of the other, and one of all begins Basics again, which only the browser
 * keeps. */
export async function refreshAll(erased: Erase) {
  try {
    await refreshStats();
    if (erased !== "practice") app.replaced.learn++;
    if (erased !== "learn") {
      marks.passed = null;
      app.replaced.practice++;
    }
  } finally {
    if (erased === "all") {
      app.setBasics(null);
      keep("games", null); // the records of the mini-games that older versions had
      app.replaced.basics++;
    }
  }
}
