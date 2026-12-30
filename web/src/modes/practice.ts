// Practice: speed. Real words of a word level. The server moves the word level and the speed goal with the rounds, so
// there is nothing to choose.

import { get } from "../core/api";
import type { PracticeResult, PracticeStats } from "../core/api-types";
import { app } from "../core/state.svelte";
import { T } from "../core/texts.svelte";
import { statsOf } from "../core/today";
import { toast } from "../ui/messages.svelte";
import { LetterStream } from "./letters";
import { changeText, whole } from "./look";
import { refreshStats } from "./refresh";
import type { Change, News, RoundResult } from "./result";
import { type Length, lengthId, type Source } from "./source";

/** How many words a usual round has: one of the Lengths in internal/config. */
export const WORDS = 30;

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
  const length = (): Length => ({ kind: "words", n: WORDS });
  // the word level of the round on the screen, set when it starts: the rounds may move it at any end of one
  let level = app.practice?.standing.level ?? 1;
  let stream = new LetterStream("practice", "", level);
  return {
    mode: "practice",
    holds: "always",
    length,
    async start() {
      // on a fresh page the first text may be asked for before the stats have come, and they say the word level
      app.practice ??= await get<PracticeStats>(statsOf("practice"));
      level = app.practice.standing.level;
      stream = new LetterStream("practice", "", level);
      return stream.start();
    },
    next: (k, r) => stream.next(k, r, WORDS),
    goal: speedGoal,
    async finish(r) {
      const goal = app.practice?.goal;
      const best = whole(app.practice?.history.best ?? 0);
      const sent = stream.result(r, lengthId(length()));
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
      return {
        result: {
          round: sent,
          best: best > 0 && whole(s?.history.best ?? 0) > best,
          changes,
          pairs: res.pairs,
        },
        // first rounds that came hard: Learn may suit the typist better, said once, as the server says it once
        next: res.toLearn ? { show: "toLearn" } : moved > 0 ? { show: "words", level: to } : null,
      };
    },
  };
}
