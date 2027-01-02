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
import { tally } from "./tally";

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
    async finish(r) {
      const round = stream.result(r, words());
      const was = marks.aim;
      const res = await stream.send<LearnResult>(round);
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshStats().catch(() => toast(T.server));
      const letter = was?.letter ?? "";
      const passed = app.learn?.letters.find((l) => l.char === letter)?.done;
      const sum = tally(r);
      const { missed } = sum;
      const title =
        was?.step === "check" && passed
          ? T.aim.done(letter)
          : missed
            ? T.result.right(words() - missed, words())
            : T.result.clean;
      return {
        round,
        ...sum,
        title,
        // what the words at the end of the text were is said with the first letter only: then it is known
        note:
          was?.step === "check"
            ? passed
              ? undefined
              : T.aim.need(app.learn?.need ?? 0)
            : missed && !app.learn?.letters.some((l) => l.done)
              ? T.result.back
              : undefined,
        card: res.finished ? "finish" : null,
      };
    },
  };
}
