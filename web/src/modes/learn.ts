// Learn keeps completed stages. Only the server can pass a check, from first attempts.
import { get } from "../core/api";
import type { LearnResult, LearnStats } from "../core/api-types";
import { fingerOf } from "../core/keys";
import type { Pace } from "../core/round";
import { app } from "../core/state.svelte";
import { T } from "../core/texts";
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
  const words = () => app.learn?.words ?? 25;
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
      // read when it is drawn: on a fresh page the fingers' colours may come after the text
      return letter
        ? {
            letter,
            get ink() {
              return aimInkOf(letter);
            },
          }
        : null;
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
      // a check not passed needs no words of its own: the mistakes are there, and the button says to try again
      const title =
        was?.step === "check" && passed ? T.aim.done(letter) : flaws.length ? T.result.mistakes : T.result.clean;
      return {
        round,
        flaws,
        title,
        next:
          next && next.letter !== letter
            ? T.aim.next(next.letter)
            : was?.step === "check" && !passed
              ? T.aim.repeat
              : T.result.next,
        card: res.finished ? "finish" : null,
      };
    },
  };
}
