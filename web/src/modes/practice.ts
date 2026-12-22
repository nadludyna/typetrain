// Practice: speed. Real words of a word level; the speed goal grows in
// steps, and the word level follows the rounds.

import { get, post } from "../core/api";
import type { PracticeResult, PracticeStats, Step } from "../core/api-types";
import { app, keep } from "../core/state.svelte";
import { T } from "../core/texts.svelte";
import { statsOf } from "../core/today";
import { VIEW_MS } from "../typing/boardState.svelte";
import { toast } from "../ui/messages.svelte";
import { LetterStream, ROUND_WORDS } from "./letters";
import type { Change } from "./result";
import { lengthOf, type Source } from "./source";

const SPRINT = 15; // a sprint's seconds until the server says which it offers

/** offered is the length of a sprint: the seconds picked, while the server offers them, else its first. */
function offered(picked: number): number {
  const sprints = app.practice?.sprints ?? [];
  return sprints.includes(picked) ? picked : (sprints[0] ?? SPRINT);
}

/** sprintSeconds is the length of the round chosen, in seconds; 0 for the usual round of words. */
export const sprintSeconds = () => (app.kind.practice === "sprint" ? offered(app.sprint) : 0);

/** setRound picks the round: a sprint of that many seconds, or the usual round of words for 0. */
export function setRound(seconds: number) {
  app.kind.practice = seconds ? "sprint" : "";
  keep("kind", app.kind);
  if (!seconds) return;
  app.sprint = seconds;
  keep("sprint", seconds);
}

export async function refreshPractice() {
  app.practice = await get<PracticeStats>(statsOf("practice"));
}

export function setLevel(level: number) {
  app.level = level;
  keep("level", level);
}

let asked = Number.NEGATIVE_INFINITY; // when a goal was last sent
let waiting: ReturnType<typeof setTimeout> | undefined;
let before: number | undefined; // the goal the server has, while another one is on its way

/** setStep is the speed goal picked by hand. The page shows it at once; the server keeps it, and the stats follow. It is
 * sent twice a second at most, the last one picked, as every key takes a new fill from it. */
export function setStep(step: number) {
  const s = app.practice;
  if (!s) return;
  before ??= s.step;
  s.step = step;
  clearTimeout(waiting);
  const mine = setTimeout(
    async () => {
      asked = performance.now();
      try {
        await post<Step>("/api/practice/step", { step });
        if (before !== undefined) before = step;
        const stats = await get<PracticeStats>(statsOf("practice"));
        if (waiting !== mine) return;
        app.practice = stats;
      } catch {
        toast(T.server);
        if (waiting !== mine) return;
        const s = app.practice;
        if (s && before !== undefined) {
          s.step = before;
          s.goal = s.goals[before] ?? s.goal; // the stats of that goal may not have been read
        }
      }
      before = undefined;
    },
    Math.max(0, asked + VIEW_MS - performance.now()),
  );
  waiting = mine;
}

/** toNext is how far the rounds at the goal have come toward the next word level, and that said in words; null at the
 * top one. The standing counts the last run of rounds at one level: it is this level's only while that is the one
 * picked. */
export function toNext(): { passes: number; up: number; said: string } | null {
  const s = app.practice;
  const words = s?.wordLevels[app.level];
  if (!s || !words) return null;
  const passes = s.standing.level === app.level ? s.standing.passes : 0;
  const up = s.standing.passesUp;
  return { passes, up, said: T.toNext(Math.max(0, up - passes), T.words(words)) };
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
  return { fill: own / of, label: `${own} / ${of} ${T.stats.owned}`, tip: toNext()?.said ?? T.stats.topLevel };
}

export function practiceSource(): Source {
  const kind = app.kind.practice;
  const level = app.level;
  const difficulty = app.difficulty;
  // read when asked: the limits come with the stats, which may arrive after the round's first words
  const limit = () => app.practice?.difficulties.find((d) => d.name === difficulty)?.mistakes ?? 0;
  const picked = app.sprint;
  const length = () => (kind === "sprint" ? `time-${offered(picked)}` : `words-${ROUND_WORDS}`);
  const stream = new LetterStream("practice", kind, level);
  return {
    mode: "practice",
    holds: true,
    get maxMistakes() {
      return limit();
    },
    length: () => lengthOf(length()),
    start: () => stream.start(),
    next: (k, r) => (kind === "sprint" ? stream.next(k, r, Number.MAX_SAFE_INTEGER) : stream.next(k, r, ROUND_WORDS)),
    async finish(r, here) {
      const goal = app.practice?.goal ?? 0;
      const struck = limit() > 0 && r.mistakes >= limit();
      const sent = stream.result(r, length(), { difficulty, struck });
      const res = await stream.send<PracticeResult>(sent);
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshPractice().catch(() => toast(T.server));
      const s = app.practice;
      const changes: Change[] = [];
      // the first rounds measure where the typist is, and then set the goal there: until they are through, the old
      // goal is no bar to reach. A round its limit ended is none of them, as it is none of the rounds the server sends
      const of = s?.calibrate ?? 0;
      const n = s?.history.rounds.length ?? 0;
      const measuring = struck ? n < of : of > 0 && n <= of;
      if (struck) changes.push({ kind: "struck" });
      else if (difficulty) changes.push({ kind: "passed" });
      if (res.newGoal) changes.push({ kind: "goal", from: goal, to: res.newGoal });
      // a new level makes a new text, which must not replace a round begun since
      const moved = struck || !here() ? null : followLevel(level, kind);
      if (moved) changes.push(moved);
      if (measuring) changes.push({ kind: "measuring", n, of });
      return {
        result: {
          round: { ...sent, consistency: res.consistency },
          // a round its limit ended failed, however fast
          reached: !struck && !measuring && goal > 0 && sent.wpm >= goal,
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
