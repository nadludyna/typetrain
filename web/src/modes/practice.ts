// Practice: speed. Real words of a word level. The server moves the word level and the speed goal with the rounds; the
// typist chooses only between a usual round and a chase.

import { get } from "../core/api";
import type { PracticeResult, PracticeStats } from "../core/api-types";
import { app, type Kind } from "../core/state.svelte";
import { keep } from "../core/stored";
import { T } from "../core/texts.svelte";
import { statsOf } from "../core/today";
import { toast } from "../ui/messages.svelte";
import { LetterStream } from "./letters";
import { changeText, whole } from "./look";
import { refreshStats } from "./refresh";
import { type Change, LATELY, latest, msPerKey, type News, type RoundResult } from "./result";
import { type Length, lengthId, type Race, type Source } from "./source";

/** How many words a usual round has: one of the Lengths in internal/config. */
export const WORDS = 30;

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

/** setKind makes the next rounds usual ones or chases. */
export function setKind(kind: Kind) {
  app.kind = kind;
  keep("kind", kind);
}

/** speedGoal is the goal to reach; none until the first rounds have measured where the typist is and set it there. */
export function speedGoal(): number | undefined {
  const s = app.practice;
  return s && s.history.rounds.length >= s.calibrate ? s.goal : undefined;
}

/** roundNews is what stands beside the numbers of the last round: what it changed, else that the typist is getting
 * tired. */
export function roundNews(landed: RoundResult | null): News | null {
  const change = landed?.changes[0];
  if (change) return { text: changeText(change), good: change.kind === "goal" && change.to > (change.from ?? 0) };
  return landed && app.practice?.tired ? { text: T.tired } : null;
}

export function practiceSource(): Source {
  const kind = app.kind;
  const chase = kind === "chase";
  const length = (): Length => (chase ? { kind: "chase", n: longest() } : { kind: "words", n: WORDS });
  // the word level of the round on the screen, set when it starts: the rounds may move it at any end of one
  let level = app.practice?.standing.level ?? 1;
  let stream = new LetterStream("practice", kind, level);
  return {
    mode: "practice",
    holds: "always",
    length,
    async start() {
      // on a fresh page the first text may be asked for before the stats have come, and they say the word level
      app.practice ??= await get<PracticeStats>(statsOf("practice"));
      level = app.practice.standing.level;
      stream = new LetterStream("practice", kind, level);
      return stream.start();
    },
    next: (k, r) => stream.next(k, r, chase ? Number.MAX_SAFE_INTEGER : WORDS),
    goal: speedGoal,
    race: () => (chase ? chaser(latest(app.practice?.history.rounds ?? [], LATELY, (r) => r.wpm) || FIRST_WPM) : null),
    async finish(r, seconds) {
      const record = longest();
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
      const to = s?.standing.level ?? level;
      const moved = to - level;
      const words = s?.wordLevels[to - 1];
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
        next: res.toLearn ? { show: "toLearn" } : moved > 0 ? { show: "words", level: to } : null,
      };
    },
  };
}
