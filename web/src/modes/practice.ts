// Practice: speed. Real words of a word level; the speed goal grows in
// steps, and the word level follows the rounds.

import { get, post } from "../core/api";
import type { PracticeResult, PracticeStats, Step } from "../core/api-types";
import { app, ROUNDS } from "../core/state.svelte";
import { keep } from "../core/stored";
import { T } from "../core/texts.svelte";
import { statsOf } from "../core/today";
import { toast } from "../ui/messages.svelte";
import { LetterStream } from "./letters";
import { changeText, whole } from "./look";
import { refreshStats } from "./refresh";
import { type Change, LATELY, latest, msPerKey, type News, type RoundResult } from "./result";
import { type Length, lengthId, type Race, type Source } from "./source";

const SPRINT = 15; // a sprint's seconds until the server says which it offers

/** offered is the length of a sprint: the seconds picked, while the server offers them, else its first. */
function offered(picked: number): number {
  const sprints = app.practice?.sprints ?? [];
  return sprints.includes(picked) ? picked : (sprints[0] ?? SPRINT);
}

// The caret of a chase begins so many letters behind the typist, at this share of their usual speed, and gets faster by so
// much of it every second. A miss brings it so many letters closer. Whoever keeps their usual speed and makes no mistake is
// caught after some 45 seconds.
const LEAD = 10;
const SLOW = 0.7;
const FASTER = 0.015;
const CLOSER = 3;
const FIRST_WPM = 30; // the usual speed before the first round

/** chaser is the other caret of a chase, for a typist whose usual speed is wpm. */
export const chaser = (wpm: number): Race => ({
  at: (ms, misses) => (SLOW * ms + (FASTER * ms * ms) / 2000) / msPerKey(wpm) + CLOSER * misses - LEAD,
  chases: true,
});

/** longest is how many seconds the best chase so far lasted; 0 with none. */
export const longest = (): number =>
  Math.max(
    0,
    ...(app.practice?.history.rounds ?? []).flatMap((r) => (r.kind === "chase" ? [Number(r.length.slice(5))] : [])),
  );

export function setChase() {
  app.kind = "chase";
  keep("kind", app.kind);
}

/** roundLength is the length of the round chosen: the words of a usual one, or the seconds of a sprint. */
export const roundLength = (): Length =>
  app.kind === "sprint" ? { kind: "time", n: offered(app.sprint) } : { kind: "words", n: app.words };

export function setRound({ kind, n }: Length) {
  app.kind = kind === "time" ? "sprint" : "";
  keep("kind", app.kind);
  const key = kind === "time" ? "sprint" : "words";
  app[key] = n;
  keep(key, n);
}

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

/** speedGoal is the goal to reach; none until the first rounds have measured where the typist is and set it there. */
export function speedGoal(): number | undefined {
  const s = app.practice;
  return s && s.history.rounds.length >= s.calibrate ? s.goal : undefined;
}

/** lengths is every length a round can have: in words, then in seconds. */
export const lengths = (s: PracticeStats): Length[] => [
  ...ROUNDS.map((n): Length => ({ kind: "words", n })),
  ...s.sprints.map((n): Length => ({ kind: "time", n })),
];

/** roundNews is what stands beside the numbers of the last round: what it changed, else that the typist is getting
 * tired. */
export function roundNews(landed: RoundResult | null): News | null {
  const change = landed?.changes[0];
  if (change) return { text: changeText(change), good: change.kind === "goal" };
  return landed && app.practice?.tired ? { text: T.tired } : null;
}

export function practiceSource(): Source {
  const kind = app.kind;
  const level = app.level;
  const { sprint, words } = app;
  // a sprint's seconds are read when asked: they come with the stats, which may arrive after the round's first words
  const chase = kind === "chase";
  const length = (): Length =>
    chase
      ? { kind: "chase", n: longest() }
      : kind === "sprint"
        ? { kind: "time", n: offered(sprint) }
        : { kind: "words", n: words };
  const stream = new LetterStream("practice", kind, level);
  return {
    mode: "practice",
    holds: "always",
    length,
    async start() {
      // on a fresh page the first text may be asked for before the stats have come, and a chase is as fast as they say
      if (chase) app.practice ??= await get<PracticeStats>(statsOf("practice"));
      return stream.start();
    },
    next: (k, r) => (kind ? stream.next(k, r, Number.MAX_SAFE_INTEGER) : stream.next(k, r, words)),
    goal: speedGoal,
    race: () => (chase ? chaser(latest(app.practice?.history.rounds ?? [], LATELY, (r) => r.wpm) || FIRST_WPM) : null),
    async finish(r, here) {
      const record = longest();
      const seconds = Math.floor(r.lasted() / 1000);
      const goal = app.practice?.goal;
      const best = whole(app.practice?.history.best ?? 0);
      const sent = stream.result(r, chase ? `time-${seconds}` : lengthId(length()));
      const res = await stream.send<PracticeResult>(sent);
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshStats().catch(() => toast(T.server));
      const s = app.practice;
      const changes: Change[] = [];
      // the first rounds measure where the typist is, and then set the goal there: until they are through, the old
      // goal is no bar to reach
      const of = s?.calibrate ?? 0;
      const n = s?.history.rounds.length ?? 0;
      const measuring = of > 0 && n <= of;
      // the last of them sets it: what those rounds were typed for is said before anything else
      const set = measuring && n === of;
      if (set && s) changes.push({ kind: "goal", to: s.goal });
      // a new level makes a new text, which must not replace a round begun since
      const moved = !here() ? 0 : followLevel(level, kind);
      const words = s?.wordLevels[app.level - 1];
      if (moved < 0 && words) changes.push({ kind: "back", words });
      if (res.newGoal && !set) changes.push({ kind: "goal", from: goal, to: res.newGoal });
      if (chase) changes.push({ kind: "held", seconds });
      return {
        result: {
          round: sent,
          best: chase ? record > 0 && seconds > record : best > 0 && whole(s?.history.best ?? 0) > best,
          changes,
          pairs: res.pairs,
        },
        // first rounds that came hard: Learn may suit the typist better, said once, as the server says it once
        next: res.toLearn ? { show: "toLearn" } : moved > 0 ? { show: "words", level: app.level } : null,
      };
    },
  };
}

// The word level follows its rounds, but only right after a usual round at
// the level in use, so a level picked by hand stays until rounds move it.
// What it gives is over 0 for a level up, under 0 for one down.
function followLevel(level: number, kind: string): number {
  const s = app.practice;
  if (!s || kind || level !== app.level || s.standing.level === level || !s.wordLevels[s.standing.level - 1]) return 0;
  if (s.standing.moved) setLevel(s.standing.level);
  return s.standing.moved;
}
