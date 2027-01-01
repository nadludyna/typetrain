// Learn: the letters, one by one, from the left. A round is a few words, each with the letter it is about, and every word
// typed right fills the letter by a step; one with a mistake comes back at the end of the text until it is right
// (core/round.ts). So a round is always half of a letter: the first with the letter on the page's keyboard, the second
// without it, as with the key in sight nobody knows if the finger finds it alone. A full letter opens the next one and
// stays full. The server counts the same when the round is saved (engine.Filled).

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
export const aimInkOf = (char: string) => `oklch(from ${app.layout?.fingers[fingerOf(char)]?.color} var(--aim-ink))`;

/** aimOf is what the next round is about. */
export function aimOf({ focus, letters, half }: Pick<LearnStats, "focus" | "letters" | "half">): Aim {
  const level = letters.find((l) => l.char === focus)?.level ?? 0;
  return { letter: focus, step: level >= 100 ? "again" : level >= half ? "memory" : "new" };
}

/** fillAfter is how full the letter is after these words of its round, in %: no further than the half it began in. */
export function fillAfter({ gain, half }: Pick<LearnStats, "gain" | "half">, from: number, words: Pace[]): number {
  return Math.min(from < half ? half : 100, from + gain * words.filter((w) => w.clean).length);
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
      marks.aim = aimOf(app.learn);
      return first;
    },
    next: (r) => stream.next(r, words()),
    aims: (text) => [...text].map((ch) => (ch === about() ? aimInkOf(ch) : "")),
    lit: (r) => r.samples.map((s) => (s && !s.errors && s.char === about() ? inkOf(s.char) : "")),
    async finish(r) {
      const round = stream.result(r, words());
      const was = marks.aim;
      const res = await stream.send<LearnResult>(round);
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshStats(true).catch(() => toast(T.server));
      const next = app.learn && aimOf(app.learn);
      const { letter = "", step = "again" } = was ?? {};
      return {
        round,
        flaws: r.flaws(),
        words: words(),
        got: step === "memory" ? T.aim.done(letter) : "",
        opened: null,
        next: !next ? T.result.next : next.step === "memory" ? T.result.next : T.aim.next(next.letter),
        card: res.finished ? "finish" : null,
      };
    },
  };
}
