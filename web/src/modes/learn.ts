// Learn: accuracy. It is a way of 26 letters (Path.svelte), walked in lessons: a lesson is a short text that is on the
// screen whole, and at its end stands what it gave: the letters typed well enough now (Lesson.svelte), or a new letter
// (Opened.svelte).

import type { LearnResult, LearnStats } from "../core/api-types";
import { app } from "../core/state.svelte";
import { keep } from "../core/stored";
import { T } from "../core/texts.svelte";
import { toast } from "../ui/messages.svelte";
import { LetterStream } from "./letters";
import { refreshStats } from "./refresh";
import { type Length, lengthId, type Source } from "./source";

/** The words of a lesson, one of the Lengths in internal/config: as many as the text has room for without a scroll. */
const LESSON: Length = { kind: "words", n: 15 };

/** slipsOf says which keys are hit instead of a letter, the most frequent first; "" for none. */
export function slipsOf(char: string): string {
  const keys = (app.learn?.confusions ?? [])
    .filter((c) => c.want === char)
    .map((c) => `${c.typed.toUpperCase()} ${c.n}×`);
  return keys.length ? `${T.letter.instead(char)}: ${keys.join(", ")}.` : "";
}

type Marks = Pick<LearnStats, "letters" | "unlocked" | "mastery" | "slip" | "fillFrom">;

/** needs is the accuracy an open letter is waited for at: the newest at the mastery mark, the others at the slip line. */
const needs = (s: Marks, i: number) => (i === s.unlocked - 1 ? s.mastery : s.slip);

/** The open letters the next one still waits for, as the server counts them (engine.NextUnlocked); none once all are open. */
export const waitsFor = (s: Marks): string[] =>
  s.unlocked < s.letters.length ? s.letters.flatMap((l, i) => (l.open && l.level < needs(s, i) ? [l.char] : [])) : [];

/** toNext is how far the next letter is from opening, 0 to 1: whole only when no letter is waited for. The newest letter
 * counts as much as all the others together, so right after one opens the way begins at nothing. */
export function toNext(s: Marks): number {
  const parts = s.letters.slice(0, s.unlocked).map((l, i) => {
    const need = needs(s, i);
    if (l.level >= need) return 1;
    // accuracy starts high: the first half of the way is up to fillFrom, and one just short of its need is short on sight
    const [half, most] = [0.5, 0.9];
    if (l.level < s.fillFrom) return (l.level / s.fillFrom) * half;
    return half + ((l.level - s.fillFrom) / (need - s.fillFrom)) * (most - half);
  });
  const newest = parts.pop() ?? 0;
  return newest * (parts.length ? parts.reduce((sum, p) => sum + p, 0) / parts.length : 1);
}

export function learnSource(): Source {
  const stream = new LetterStream("learn", "", 0, app.learnPick);
  return {
    mode: "learn",
    length: () => LESSON,
    start: () => stream.start(),
    next: (k, r) => stream.next(k, r, LESSON.n),
    async finish(r) {
      const round = stream.result(r, lengthId(LESSON));
      const before = app.learn ? waitsFor(app.learn) : [];
      const res = await stream.send<LearnResult>(round);
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshStats().catch(() => toast(T.server));
      const finish = app.learn?.letters.every((l) => l.open) ?? false;
      // a typist who types already hears once that Learn starts from zero, and where their speed is trained
      const skilled = !!res.skilled && !app.offered && !finish;
      if (skilled) {
        app.offered = true;
        keep("offered", true);
      }
      if (res.newLetter) {
        app.setPick(""); // the next lesson is about the new letter
        return { result: null, next: finish ? { show: "finish" } : { show: "opened", letter: res.newLetter, skilled } };
      }
      if (skilled) return { result: null, next: { show: "skilled" } };
      return { result: null, next: { show: "lesson", accuracy: round.accuracy, before } };
    },
  };
}
