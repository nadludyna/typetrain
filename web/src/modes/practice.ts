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
import { refreshStats } from "./refresh";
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
  { standing: { fill, gain }, tempo }: Pick<PracticeStats, "standing" | "tempo">,
  words: Pace[],
): number {
  return Math.min(100, fill + gain * words.filter((word) => word.clean && inTempo(word, tempo)).length);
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
      const sent = stream.result(r, lengthId(length()));
      await stream.send<PracticeResult>(sent);
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshStats().catch(() => toast(T.server));
      const moved = (app.practice?.standing.level ?? level) - level;
      return {
        result: { round: sent, changes: [] },
        next: moved > 0 ? { show: "words" } : null,
      };
    },
  };
}
