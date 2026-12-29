// Learn: accuracy. Every open letter has an accuracy of 0 to 100 %, which the presses of a round move while it is typed
// (Marks.svelte). A letter that got to 100 is mastered, and once all the open ones are, a round opens the next
// (Opened.svelte).

import type { LearnResult, LearnStats, Letter, Sample } from "../core/api-types";
import { app } from "../core/state.svelte";
import { keep } from "../core/stored";
import { T } from "../core/texts.svelte";
import { toast } from "../ui/messages.svelte";
import { LetterStream } from "./letters";
import { refreshStats } from "./refresh";
import { type Length, lengthId, type Source } from "./source";

/** slipsOf says which keys are hit instead of a letter, the most frequent first; "" for none. */
export function slipsOf(char: string): string {
  const keys = (app.learn?.confusions ?? [])
    .filter((c) => c.want === char)
    .map((c) => `${c.typed.toUpperCase()} ${c.n}×`);
  return keys.length ? `${T.letter.instead(char)}: ${keys.join(", ")}.` : "";
}

type Marks = Pick<LearnStats, "letters" | "gain" | "loss">;

/** accuracyAfter is each letter's accuracy in %, after these presses: counted as the server does when the round is saved
 * (engine.Accuracy). */
export function accuracyAfter(s: Marks, presses: Sample[]): Record<string, number> {
  const out = Object.fromEntries(s.letters.map((l) => [l.char, l.level]));
  for (const { char, errors } of presses) {
    const was = out[char];
    if (was !== undefined) out[char] = errors ? Math.max(0, was - s.loss) : Math.min(100, was + s.gain);
  }
  return out;
}

/** inWork is the open letters still to be mastered, in the order they opened, `most` of them at the most. The one the
 * rounds lean on is always among them. */
export function inWork(s: Pick<LearnStats, "letters" | "focus">, focus: string, most: number): Letter[] {
  const open = s.letters.filter((l) => l.open);
  const lean = open.find((l) => l.char === focus) ?? open.find((l) => l.char === s.focus);
  const left = open.filter((l) => !l.done && l !== lean);
  const all = lean ? [lean, ...left] : left;
  const taken = all.slice(0, most);
  return open.filter((l) => taken.includes(l));
}

export function learnSource(): Source {
  const stream = new LetterStream("learn", "", 0, app.learnPick);
  const length: Length = { kind: "words", n: app.run };
  return {
    mode: "learn",
    length: () => length,
    start: () => stream.start(),
    next: (k, r) => stream.next(k, r, length.n),
    async finish(r) {
      const round = stream.result(r, lengthId(length));
      const res = await stream.send<LearnResult>(round);
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshStats().catch(() => toast(T.server));
      // a typist who types already hears once that Learn starts from zero, and where their speed is trained
      const skilled = !!res.skilled && !app.offered && !res.finished;
      if (skilled) {
        app.offered = true;
        keep("offered", true);
      }
      if (res.newLetter) app.setPick(""); // the next round is about the new letter
      return {
        result: { round, changes: [], pairs: [] },
        next: res.finished
          ? { show: "finish" }
          : res.newLetter
            ? { show: "opened", letter: res.newLetter, skilled }
            : skilled
              ? { show: "skilled" }
              : null,
      };
    },
  };
}
