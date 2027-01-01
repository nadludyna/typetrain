// Practice: real words of a level, so many of the most common ones. Each word typed right fills the level, and a full one
// opens the next, so there is nothing to choose. A word with a mistake comes back at the end of the text until it is right
// (core/round.ts), so every round fills the level by as much.

import { get } from "../core/api";
import type { PracticeResult, PracticeStats } from "../core/api-types";
import type { Pace } from "../core/round";
import { app } from "../core/state.svelte";
import { T } from "../core/texts";
import { statsOf } from "../core/today";
import { toast } from "../ui/messages.svelte";
import { LetterStream } from "./letters";
import { marks } from "./marks.svelte";
import { refreshStats } from "./refresh";
import type { Source } from "./source";

/** How many words a round has: one of the Lengths in internal/config. Four rounds are a level. */
export const WORDS = 25;

/** fillAfter is how full the level is after these words, in % (levels.Fill): a full one stays so. */
export function fillAfter({ fill, gain }: Pick<PracticeStats["standing"], "fill" | "gain">, words: Pace[]): number {
  return Math.min(100, fill + gain * words.filter((word) => word.clean).length);
}

/** passedBy is the level that a round has passed: the one below the level it opened or, where none is left to open, the
 * last one, in the round that filled it. null for none. */
export function passedBy(before: PracticeStats["standing"], after: PracticeStats["standing"]): number | null {
  if (after.level > before.level) return after.level - 1;
  return before.fill < 100 && after.fill >= 100 ? after.level : null;
}

export function practiceSource(): Source {
  // the word level of the round on the screen, set when it starts: the rounds may move it at any end of one
  let level = app.practice?.standing.level ?? 1;
  let targets: string[] = [];
  let stream = new LetterStream("practice", level);
  return {
    mode: "practice",
    words: () => WORDS,
    async start() {
      // on a fresh page the first text may be asked for before the stats have come, and they say the word level
      app.practice ??= await get<PracticeStats>(statsOf("practice"));
      level = app.practice.standing.level;
      stream = new LetterStream("practice", level);
      const first = await stream.start();
      targets = first.pairs.map(({ pair }) => pair);
      marks.passed = null;
      return first;
    },
    next: (r) => stream.next(r, WORDS),
    async finish(r) {
      const round = stream.result(r, WORDS);
      // A family selected by the generator may not occur in a shortened round.
      const words = r.soFar();
      const pairs = [...new Set(targets)].filter((pair) => words.some((word) => word.includes(pair))).slice(0, 2);
      const before = app.practice?.standing;
      await stream.send<PracticeResult>(round);
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshStats().catch(() => toast(T.server));
      const now = app.practice;
      if (before && now) marks.passed = passedBy(before, now.standing);
      const at = now?.standing.level ?? level;
      const flaws = r.flaws();
      const opened = marks.passed !== null && marks.passed < at;
      return {
        round,
        flaws,
        first: r.wordsLoaded - flaws.length,
        total: r.wordsLoaded,
        title: marks.passed ? T.level.done(marks.passed) : T.result.done,
        note: pairs.length ? T.result.pairs(pairs) : "",
        next:
          opened && now
            ? T.result.nextIs(`${T.level.at(at)}, ${T.level.words(now.wordLevels[at - 1] ?? 0)}`)
            : T.result.next,
        card: null,
      };
    },
  };
}
