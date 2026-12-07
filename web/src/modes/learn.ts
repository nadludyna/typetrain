// Learn: accuracy. Letters open one at a time; a round is 30 words.

import { get, post } from "../core/api";
import type { LearnResult, LearnStats, Letter } from "../core/api-types";
import { app } from "../core/state.svelte";
import { T } from "../core/texts.svelte";
import { toast } from "../ui/messages.svelte";
import { LetterStream, ROUND_WORDS } from "./letters";
import { measures, missed } from "./result";
import type { Source } from "./source";

export async function refreshLearn() {
  app.learn = await get<LearnStats>("/api/learn/stats");
}

/** setMastery picks the accuracy a letter is mastered at; the ring's mark moves to it. */
export async function setMastery(mastery: number) {
  try {
    await post("/api/learn/mastery", { mastery });
    await refreshLearn();
  } catch {
    toast(T.server);
  }
}

/** learnFocus is the letter the round leans on: the one the server gave the round, before a round the one its stats
 * name for the next, else the newest open letter. */
export function learnFocus(
  s: Pick<LearnStats, "letters" | "unlocked" | "focus"> | null = app.learn,
  pick = app.learnFocus,
): string {
  if (!s) return "";
  const open = s.letters.slice(0, s.unlocked);
  const isOpen = (c: string) => open.some((l) => l.char === c);
  if (isOpen(pick)) return pick;
  if (isOpen(s.focus)) return s.focus;
  return open.at(-1)?.char ?? "";
}

/** learnTarget is the letter this round leans on and the line it must reach for the rounds to move on: the mastery
 * mark, for the newest letter and for an older one that slipped alike. An older letter comes into focus under the slip
 * line, and the server keeps it there until it is back at the mark (engine.FocusLetter), not just over the slip line. */
export function learnTarget(
  s: Pick<LearnStats, "letters" | "unlocked" | "focus" | "mastery"> | null = app.learn,
  pick = app.learnFocus,
): { letter: Letter; line: number; next: Letter | undefined; holding: boolean } | null {
  const newest = s?.letters[s.unlocked - 1];
  if (!s || !newest) return null;
  const c = learnFocus(s, pick);
  const letter = s.letters.find((l) => l.char === c) ?? newest;
  const holding = letter !== newest;
  return { letter, line: s.mastery, next: s.letters[s.unlocked], holding };
}

/** liveLevel is a letter's accuracy while a round is typed: the round's own presses of it weigh in more the more it is
 * pressed; the saved level replaces it when the round is in. Whole percents, so what shows it is drawn again only when
 * the number changes. */
export function liveLevel(letter: Letter): number {
  const [right = 0, all = 0] = app.liveLetters[letter.char] ?? [];
  if (!all) return Math.round(letter.level);
  const w = all / (all + 20);
  return Math.round(letter.level * (1 - w) + (right / all) * 100 * w);
}

export function learnSource(): Source {
  const stream = new LetterStream("learn", "", 0, app.learnPick);
  return {
    mode: "learn",
    maxMistakes: 0,
    length: () => ({ kind: "words", n: ROUND_WORDS }),
    async start() {
      const pieces = await stream.start();
      app.learnFocus = pieces[0]?.focus ?? "";
      return pieces;
    },
    next: (k, r) => stream.next(k, r, ROUND_WORDS),
    async finish(r) {
      const res = await stream.send<LearnResult>(r, "words-30");
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshLearn().catch(() => toast(T.server));
      const s = app.learn;
      const values = { accuracy: r.accuracy(), speed: r.wpm(), steadiness: res.consistency };
      return {
        show: "strip",
        result: {
          measures: measures(["accuracy", "speed", "steadiness"], values, s?.history.rounds ?? [], s?.mastery),
          changes: res.newLetter ? [{ kind: "letter", letter: res.newLetter }] : [],
          tired: s?.tired ?? false,
          words: r.wordSpeeds(),
          pairs: [],
          missed: missed(r.typedSamples()),
          screen: false,
        },
        next: res.newLetter
          ? { show: "letter", letter: res.newLetter, finish: s?.letters.every((l) => l.open) ?? false }
          : null,
      };
    },
  };
}
