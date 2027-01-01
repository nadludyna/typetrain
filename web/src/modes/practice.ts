// Practice: real words of a level, so many of the most common ones. Each word typed right fills the level, and a full one
// opens the next, so there is nothing to choose. A word with a mistake comes back at the end of the text until it is right
// (core/round.ts), so every round fills the level by as much.

import { get } from "../core/api";
import type { PracticeResult, PracticeStats } from "../core/api-types";
import type { Pace } from "../core/round";
import { app } from "../core/state.svelte";
import { T } from "../core/texts";
import { toast } from "../ui/messages.svelte";
import { LetterStream } from "./letters";
import { Live } from "./live";
import { marks } from "./marks.svelte";
import { refreshStats } from "./refresh";
import type { Source } from "./source";

/** How many words a round has: one of the Lengths in internal/config. Four rounds are a level. */
export const WORDS = 25;
const MEASURED = 6; // so many bars say what they are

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
  let stream = new LetterStream("practice", level);
  let live = new Live(stream, [], WORDS);
  return {
    mode: "practice",
    words: () => WORDS,
    async start() {
      // on a fresh page the first text may be asked for before the stats have come, and they say the word level
      app.practice ??= await get<PracticeStats>("/api/practice/stats");
      level = app.practice.standing.level;
      stream = new LetterStream("practice", level);
      const first = await stream.start();
      live = new Live(stream, first.words.flat(), WORDS);
      marks.passed = null;
      return { ...first, words: live.first() };
    },
    next: (r) => live.next(r),
    hints(typed) {
      const before = app.practice?.history.count ?? 0;
      if (!typed)
        return before > 1
          ? [
              ["level", T.guide.level],
              ["tab", T.guide.tab],
            ]
          : [["level", T.guide.level]];
      return before && typed >= MEASURED ? [["bars", T.guide.bars]] : [];
    },
    async finish(r) {
      const round = stream.result(r, WORDS);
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
        title: marks.passed ? T.level.done(marks.passed) : flaws.length ? T.result.mistakes : T.result.clean,
        next: opened ? T.level.go(at) : T.result.next,
        card: null,
      };
    },
  };
}
