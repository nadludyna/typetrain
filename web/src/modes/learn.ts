// Learn keeps completed stages. Only the server can pass a check, from first attempts.
import { get } from "../core/api";
import type { LearnResult, LearnStats } from "../core/api-types";
import { aimInkOf, inkOf } from "../core/keys";
import type { Pace } from "../core/round";
import { app } from "../core/state.svelte";
import { T } from "../core/texts";
import { toast } from "../ui/messages.svelte";
import { LetterStream } from "./letters";
import { type Aim, marks } from "./marks.svelte";
import { refreshStats } from "./refresh";
import type { Source } from "./source";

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
  return {
    mode: "learn",
    words,
    async start() {
      app.learn ??= await get<LearnStats>("/api/learn/stats");
      const first = await stream.start();
      marks.aim = aimOf(app.learn);
      return first;
    },
    next: async (r) => ({ words: await stream.next(r, words()), served: true }),
    aim() {
      const letter = marks.aim?.letter;
      // read when it is drawn: on a fresh page the fingers' colours may come after the text
      return letter
        ? {
            letter,
            get ink() {
              return aimInkOf(letter);
            },
            get lit() {
              return inkOf(letter);
            },
          }
        : null;
    },
    hints(typed) {
      const { letter, step } = marks.aim ?? {};
      if (typed || !letter) return [];
      if (step === "new") return [["letter", T.guide.letter(letter)]];
      if (step === "memory")
        return [
          ["memory", T.guide.memory(letter)],
          ["tab", T.guide.tab],
        ];
      return step === "check" ? [["check", T.guide.check(letter, app.learn?.need ?? 0, words())]] : [];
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
      const title =
        was?.step === "check"
          ? passed
            ? T.aim.done(letter)
            : T.aim.missed(words() - flaws.length, words(), app.learn?.need ?? 0)
          : flaws.length
            ? T.result.mistakes
            : T.result.clean;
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
