// Practice: real words of a level, so many of the most common ones. Each word typed right fills the level, and a full one
// opens the next, so there is nothing to choose. A word with a mistake comes back at the end of the text until it is right
// (core/round.ts), so every round fills the level by as much.

import { get } from "../core/api";
import type { Portions, PracticeResult, PracticeStats } from "../core/api-types";
import type { Pace } from "../core/round";
import { app } from "../core/state.svelte";
import { T } from "../core/texts.svelte";
import { statsOf } from "../core/today";
import { toast } from "../ui/messages.svelte";
import { LetterStream } from "./letters";
import { marks } from "./marks.svelte";
import { refreshStats } from "./refresh";
import type { Source } from "./source";

/** How many words a round has: one of the Lengths in internal/config. Four rounds are a level. */
export const WORDS = 25;

// the letters a round is about: one colour for all of them, the blue of what counts in Reinforce
const AIM_INK = "oklch(from var(--good-round) var(--aim-ink))";
const LIT_INK = "var(--good-round)";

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

/** hardIn is the pairs of letters the typist finds hardest that these words bring more of: what the round is about. */
function hardIn({ words: portions, pairs }: Portions): string[] {
  const words = portions.flat();
  return pairs.map((p) => p.pair).filter((pair) => words.filter((w) => w.includes(pair)).length > 1);
}

export function practiceSource(): Source {
  // the word level of the round on the screen, set when it starts: the rounds may move it at any end of one
  let level = app.practice?.standing.level ?? 1;
  let stream = new LetterStream("practice", level);
  let hard: string[] = [];
  /** the letters of a text that stand in one of these pairs */
  const inPair = (text: string, i: number) =>
    hard.some((p) => text.startsWith(p, i) || (i > 0 && text.startsWith(p, i - 1)));
  return {
    mode: "practice",
    aims: (text) => [...text].map((_, i) => (inPair(text, i) ? AIM_INK : "")),
    lit: (r) => r.samples.map((s, i) => (s && !s.errors && inPair(r.text, i) ? LIT_INK : "")),
    words: () => WORDS,
    async start() {
      // on a fresh page the first text may be asked for before the stats have come, and they say the word level
      app.practice ??= await get<PracticeStats>(statsOf("practice"));
      level = app.practice.standing.level;
      stream = new LetterStream("practice", level);
      const first = await stream.start();
      marks.passed = null;
      hard = hardIn(first);
      marks.hard = hard;
      return first;
    },
    next: (r) => stream.next(r, WORDS),
    async finish(r) {
      const round = stream.result(r, WORDS);
      const before = app.practice?.standing;
      await stream.send<PracticeResult>(round);
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshStats(true).catch(() => toast(T.server));
      const now = app.practice;
      if (before && now) marks.passed = passedBy(before, now.standing);
      const at = now?.standing.level ?? level;
      const opened = marks.passed !== null && marks.passed < at && now;
      return {
        round,
        flaws: r.flaws(),
        words: WORDS,
        got: marks.passed && !opened ? T.level.done(marks.passed) : "",
        opened: opened
          ? { title: T.level.done(marks.passed ?? 0), what: T.level.opens(at, now.wordLevels[at - 1] ?? 0) }
          : null,
        next: opened ? T.level.start(at) : T.result.next,
        card: null,
      };
    },
  };
}
