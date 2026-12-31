// Learn keeps completed stages. Only the server can pass a check, from first attempts.
import { get } from "../core/api";
import type { LearnResult, LearnStats } from "../core/api-types";
import { fingerOf } from "../core/keys";
import type { Pace } from "../core/round";
import { app } from "../core/state.svelte";
import { T } from "../core/texts.svelte";
import { statsOf } from "../core/today";
import { toast } from "../ui/messages.svelte";
import { LetterStream } from "./letters";
import { type Aim, marks } from "./marks.svelte";
import { refreshStats } from "./refresh";
import type { Source } from "./source";

/** inkOf is the colour of a letter that counted: its finger's, dark or light enough to be read. */
export const inkOf = (char: string) => `oklch(from ${app.layout?.fingers[fingerOf(char)]?.color} var(--lit-ink))`;
/** aimInkOf is the same colour as quiet as the text to come. */
const aimInkOf = (char: string) => `oklch(from ${app.layout?.fingers[fingerOf(char)]?.color} var(--aim-ink))`;

/** aimOf is what the next round is about. */
export function aimOf({ focus, letters, half, check }: Pick<LearnStats, "focus" | "letters" | "half" | "check">): Aim {
  const level = letters.find((l) => l.char === focus)?.level ?? 0;
  return { letter: focus, step: level >= 100 ? "again" : level >= check ? "check" : level >= half ? "memory" : "new" };
}

/** Show practice progress live. The check is scored once, after the round. */
export function fillAfter(
  { gain, half, check, words }: Pick<LearnStats, "gain" | "half" | "check" | "words">,
  from: number,
  paces: Pace[],
): number {
  const clean = paces.filter((w) => w.clean).length;
  if (from >= check) return from;
  return from < half
    ? Math.min(half, from + gain * clean)
    : Math.min(check, from + Math.floor((clean * (check - half)) / words));
}

export function learnSource(): Source {
  const stream = new LetterStream("learn");
  const words = () => app.learn?.words ?? 10;
  const about = () => marks.aim?.letter ?? "";
  return {
    mode: "learn",
    words,
    async start() {
      app.learn ??= await get<LearnStats>(statsOf("learn"));
      const first = await stream.start();
      const aim = aimOf(app.learn);
      const review = first.review;
      if (
        review &&
        first.words
          .flat()
          .slice(0, words())
          .some((word) => word.includes(review.target))
      )
        aim.review = review;
      marks.aim = aim;
      return first;
    },
    next: (r) => stream.next(r, words()),
    lit: (r) => r.samples.map((s) => (s && !s.errors && s.char === about() ? inkOf(s.char) : "")),
    aim() {
      const letter = about();
      return letter ? { letter, ink: aimInkOf(letter) } : null;
    },
    async finish(r) {
      const round = stream.result(r, words());
      const was = marks.aim;
      const res = await stream.send<LearnResult>(round);
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshStats().catch(() => toast(T.server));
      const next = app.learn && aimOf(app.learn);
      const letter = was?.letter ?? "";
      const passed = app.learn?.letters.find((l) => l.char === letter)?.done;
      const flaws = r.flaws();
      const total = r.wordsLoaded;
      const first = total - flaws.length;
      const checking = was?.step === "check";
      const review = was?.review;
      const examples = review ? r.paces().filter((pace) => pace.word.includes(review.target)) : [];
      const title = checking
        ? passed
          ? T.aim.done
          : T.aim.retry
        : was?.step === "memory"
          ? T.aim.recall
          : was?.step === "new"
            ? T.aim.guided
            : T.result.done;
      const action =
        next?.step === "check"
          ? checking
            ? T.aim.repeat(next.letter)
            : T.aim.check(next.letter)
          : next?.step === "memory"
            ? T.aim.memory(next.letter)
            : next
              ? T.aim.by(next.letter, fingerOf(next.letter))
              : "";
      return {
        round,
        flaws,
        title,
        study: {
          letter,
          first,
          total,
          goal: checking ? app.learn?.required : undefined,
          review:
            review && examples.length
              ? { ...review, count: examples.length, clean: examples.filter((w) => w.clean && !w.retried).length }
              : undefined,
        },
        next: next?.step === "check" ? action : T.result.nextIs(action),
        card: res.finished ? "finish" : null,
      };
    },
  };
}
