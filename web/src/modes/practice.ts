// Practice: real words of a level, so many of the most common ones. Each word typed right and in the typist's own tempo
// fills the level, and a full one opens the next, so there is nothing to choose.

import { get } from "../core/api";
import type { PracticeResult, PracticeStats } from "../core/api-types";
import type { Pace } from "../core/round";
import { app } from "../core/state.svelte";
import { T } from "../core/texts.svelte";
import { statsOf } from "../core/today";
import { toast } from "../ui/messages.svelte";
import { LetterStream } from "./letters";
import { changeText, whole } from "./look";
import { refreshStats } from "./refresh";
import type { News, RoundResult } from "./result";
import { type Length, lengthId, type Source } from "./source";

/** How many words a usual round has: one of the Lengths in internal/config. */
export const WORDS = 30;

/** inTempo is whether a word took no longer than its letters may in the typist's own tempo, as the server judges it
 * (engine.Word.InTempo). */
export function inTempo({ presses }: Pick<Pace, "presses">, tempo: PracticeStats["tempo"]): boolean {
  let [took, may] = [0, 0];
  presses.forEach(({ char, ms }, i) => {
    const limit = tempo[char]?.[i ? "inside" : "start"] ?? 0;
    if (ms > 0 && limit > 0) [took, may] = [took + ms, may + limit];
  });
  return took <= may;
}

/** fillAfter is how full the level is after these words, in % (levels.Fill): a full one stays so. */
export function fillAfter(
  { standing: { fill, gain, loss }, tempo }: Pick<PracticeStats, "standing" | "tempo">,
  words: Pace[],
): number {
  let now = fill;
  for (const word of words) {
    if (now >= 100) return 100;
    now = !word.clean ? Math.max(0, now - loss) : inTempo(word, tempo) ? Math.min(100, now + gain) : now;
  }
  return now;
}

/** roundNews is what the last round says beside its numbers: that the typist is getting tired. How far it filled the level
 * shows over the text (Level.svelte). */
export function roundNews(landed: RoundResult | null): News | null {
  const change = landed?.changes[0];
  if (change) return { text: changeText(change) };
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
    async finish(r) {
      const best = whole(app.practice?.history.best ?? 0);
      const sent = stream.result(r, lengthId(length()));
      const res = await stream.send<PracticeResult>(sent);
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshStats().catch(() => toast(T.server));
      const s = app.practice;
      const at = s?.standing;
      const moved = (at?.level ?? level) - level;
      return {
        result: {
          round: sent,
          best: best > 0 && whole(s?.history.best ?? 0) > best,
          changes: [],
        },
        // first rounds that came hard: Learn may suit the typist better, said once, as the server says it once
        next: res.toLearn ? { show: "toLearn" } : moved > 0 ? { show: "words" } : null,
      };
    },
  };
}
