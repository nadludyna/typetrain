// Practice: speed. Real words of a word level; the speed goal grows in
// steps, and the word level follows the rounds.

import { get, post } from "../core/api";
import type { PracticeResult, PracticeStats, Step } from "../core/api-types";
import type { Round } from "../core/round";
import { app, type Hardness } from "../core/state.svelte";
import { keep } from "../core/stored";
import { T } from "../core/texts.svelte";
import { statsOf } from "../core/today";
import { toast } from "../ui/messages.svelte";
import { LetterStream, ROUND_WORDS } from "./letters";
import { refreshStats } from "./refresh";
import type { Change } from "./result";
import { lengthOf, type Source } from "./source";

const SPRINT = 15; // a sprint's seconds until the server says which it offers

/** offered is the length of a sprint: the seconds picked, while the server offers them, else its first. */
function offered(picked: number): number {
  const sprints = app.practice?.sprints ?? [];
  return sprints.includes(picked) ? picked : (sprints[0] ?? SPRINT);
}

/** sprintSeconds is the length of the round chosen, in seconds; 0 for the usual round of words. */
export const sprintSeconds = () => (app.kind === "sprint" ? offered(app.sprint) : 0);

/** setRound picks the round: a sprint of that many seconds, or the usual round of words for 0. */
export function setRound(seconds: number) {
  app.kind = seconds ? "sprint" : "";
  keep("kind", app.kind);
  if (!seconds) return;
  app.sprint = seconds;
  keep("sprint", seconds);
}

/** limitOf is the mistake that ends a round of a difficulty; 0 for the one that has none. */
export const limitOf = (h: Hardness) => app.practice?.difficulties.find((d) => d.name === h)?.mistakes ?? 0;

export function setLevel(level: number) {
  app.level = level;
  keep("level", level);
}

let picks = 0; // the goals picked by hand so far
let turn: Promise<unknown> = Promise.resolve(); // the goals on their way to the server
let kept: number | undefined; // the step the server has, while another one is on its way

function showStep(step: number) {
  const s = app.practice;
  if (s) app.practice = { ...s, step, goal: s.goals[step] ?? s.goal };
}

/** setStep is the speed goal picked by hand. The page shows it at once; the server keeps it, and the stats follow. The
 * goals go one at a time, without those left for another meanwhile, so the server ends with the one on the page. */
export async function setStep(step: number) {
  if (!app.practice) return;
  const mine = ++picks;
  const overtaken = () => mine !== picks;
  kept ??= app.practice.step;
  showStep(step);
  const sent = turn.then(async () => {
    if (overtaken()) return;
    await post<Step>("/api/practice/step", { step });
    kept = step;
  });
  turn = sent.catch(() => {});
  try {
    await sent;
    if (overtaken()) return;
    const stats = await get<PracticeStats>(statsOf("practice"));
    if (overtaken()) return;
    app.practice = stats;
  } catch {
    toast(T.server);
    if (overtaken()) return;
    showStep(kept ?? step);
  }
  kept = undefined;
}

/** toNext is how far the rounds at the goal have come toward the next word level, and that said in words; null at the
 * top one. The standing counts the last run of rounds at one level: it is this level's only while that is the one
 * picked. */
export function toNext(): { passes: number; up: number; words: number; said: string } | null {
  const s = app.practice;
  const words = s?.wordLevels[app.level];
  if (!s || !words) return null;
  const passes = s.standing.level === app.level ? s.standing.passes : 0;
  const up = s.standing.passesUp;
  return { passes, up, words, said: T.toNext(Math.max(0, up - passes), s.standing.passAccuracy, words) };
}

/** measured is how many of the first rounds are typed, which measure where the typist is and then set the goal there;
 * null once they all are. */
export function measured(): { n: number; of: number } | null {
  const s = app.practice;
  const n = s?.history.rounds.length ?? 0;
  return s && n < s.calibrate ? { n, of: s.calibrate } : null;
}

/** speedGoal is the goal to reach; none while the first rounds measure for one. */
export const speedGoal = () => (measured() ? undefined : app.practice?.goal);

/** ownedCount is the space bar of Practice's stats: the words of the level that are owned, and in its tip the way to the
 * next level. */
export function ownedCount() {
  const own = app.practice?.owned[app.level - 1] ?? 0;
  const of = app.practice?.wordLevels[app.level - 1];
  if (!of) return undefined;
  return { fill: own / of, label: T.stats.owned(own, of), tip: toNext()?.said ?? T.stats.topLevel };
}

export function practiceSource(): Source {
  const kind = app.kind;
  const level = app.level;
  const difficulty = app.difficulty;
  // the limit is read when asked: it comes with the stats, which may arrive after the round's first words
  const over = (r: Round) => limitOf(difficulty) > 0 && r.mistakes >= limitOf(difficulty);
  const picked = app.sprint;
  const length = () => (kind === "sprint" ? `time-${offered(picked)}` : `words-${ROUND_WORDS}`);
  const stream = new LetterStream("practice", kind, level);
  return {
    mode: "practice",
    holds: true,
    struck: over,
    length: () => lengthOf(length()),
    start: () => stream.start(),
    next: (k, r) => (kind === "sprint" ? stream.next(k, r, Number.MAX_SAFE_INTEGER) : stream.next(k, r, ROUND_WORDS)),
    async finish(r, here) {
      const goal = app.practice?.goal ?? 0;
      const passes = toNext()?.passes ?? 0;
      const best = Math.round(app.practice?.history.best ?? 0);
      const struck = over(r);
      const sent = stream.result(r, length(), { difficulty, struck });
      const res = await stream.send<PracticeResult>(sent);
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshStats().catch(() => toast(T.server));
      const s = app.practice;
      const changes: Change[] = [];
      // the first rounds measure where the typist is, and then set the goal there: until they are through, the old
      // goal is no bar to reach. A round its limit ended is none of them, as it is none of the rounds the server sends
      const of = s?.calibrate ?? 0;
      const n = s?.history.rounds.length ?? 0;
      const measuring = struck ? n < of : of > 0 && n <= of;
      // the last of them sets it: what those rounds were typed for is said before anything else
      const set = measuring && !struck && n === of;
      if (struck) changes.push({ kind: "struck" });
      if (set && s) changes.push({ kind: "goal", to: s.goal });
      // a new level makes a new text, which must not replace a round begun since
      const moved = struck || !here() ? null : followLevel(level, kind);
      if (moved) changes.push(moved);
      if (res.newGoal && !set) changes.push({ kind: "goal", from: goal, to: res.newGoal });
      if (measuring && !set) changes.push({ kind: "measuring", n, of });
      const next = toNext();
      if (!moved && next && next.passes > passes)
        changes.push({ kind: "closer", left: next.up - next.passes, of: next.up, words: next.words });
      if (!struck && difficulty) changes.push({ kind: "passed" });
      return {
        result: {
          round: { ...sent, consistency: res.consistency },
          // a round its limit ended failed, however fast
          reached: !struck && !measuring && goal > 0 && sent.wpm >= goal,
          best: best > 0 && Math.round(s?.history.best ?? 0) > best,
          changes,
          pairs: res.pairs,
          next: res.next,
        },
        // first rounds that came hard: Learn may suit the typist better, said once, as the server says it once
        next: res.toLearn ? { show: "toLearn" } : null,
      };
    },
  };
}

// The word level follows its rounds, but only right after a usual round at
// the level in use, so a level picked by hand stays until rounds move it.
function followLevel(level: number, kind: string): Change | null {
  const s = app.practice;
  if (!s || kind || !s.standing.moved || level !== app.level || s.standing.level === level) return null;
  const words = s.wordLevels[s.standing.level - 1];
  if (!words) return null;
  setLevel(s.standing.level);
  return { kind: "level", up: s.standing.moved > 0, words };
}
