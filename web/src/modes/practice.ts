// Practice: speed. Real words of a level: so many of the most common ones. Accurate rounds move the level up, so there
// is nothing to choose.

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

/** roundNews is what stands beside the numbers of the last round: a level lost, else that the typist is getting tired,
 * else whether the round has passed. */
export function roundNews(landed: RoundResult | null): News | null {
  const change = landed?.changes[0];
  if (landed && app.practice?.tired && change?.kind !== "back") return { text: T.tired };
  return change ? { text: changeText(change), good: change.kind === "round" && change.passed } : null;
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
    async finish(r) {
      const best = whole(app.practice?.history.best ?? 0);
      const sent = stream.result(r, lengthId(length()));
      const res = await stream.send<PracticeResult>(sent);
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshStats().catch(() => toast(T.server));
      const s = app.practice;
      const changes: Change[] = [];
      const at = s?.standing;
      const moved = (at?.level ?? level) - level;
      if (at && moved < 0) changes.push({ kind: "back", level: at.level });
      // at the last level there is nothing left to pass
      else if (at && !moved && level < s.wordLevels.length)
        changes.push({ kind: "round", passed: whole(sent.accuracy) >= at.passAccuracy });
      return {
        result: {
          round: sent,
          best: best > 0 && whole(s?.history.best ?? 0) > best,
          changes,
        },
        // first rounds that came hard: Learn may suit the typist better, said once, as the server says it once
        next: res.toLearn ? { show: "toLearn" } : moved > 0 ? { show: "words" } : null,
      };
    },
  };
}
