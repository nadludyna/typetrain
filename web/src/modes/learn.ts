// Learn: accuracy. Letters open one at a time, in the middle of the text: its rounds follow each other without a stop, and
// one ends after 30 words, or as soon as the next letter is earned.

import type { LearnResult, LearnStats, Letter } from "../core/api-types";
import { app } from "../core/state.svelte";
import { keep } from "../core/stored";
import { T } from "../core/texts.svelte";
import type { Space } from "../typing/boardState.svelte";
import { toast } from "../ui/messages.svelte";
import { LetterStream, ROUND_WORDS } from "./letters";
import { refreshStats } from "./refresh";
import type { RoundResult } from "./result";
import type { Source } from "./source";

/** learnFocus is the letter the round leans on: the one the server gave the round, before a round the one its stats
 * name for the next. */
export function learnFocus(
  s: Pick<LearnStats, "letters" | "unlocked" | "focus"> | null = app.learn,
  pick = app.leans.learn.focus,
): string {
  if (!s) return "";
  return s.letters.slice(0, s.unlocked).some((l) => l.char === pick) ? pick : s.focus;
}

/** learnTarget is the letter this round leans on: the newest, or an older one under the slip line, which the server keeps in
 * focus until it is back at the mastery mark (engine.FocusLetter). With every letter open each round leans on the lowest
 * one. */
export function learnTarget(
  s: Pick<LearnStats, "letters" | "unlocked" | "focus"> | null = app.learn,
  pick = app.leans.learn.focus,
): Letter | null {
  const c = learnFocus(s, pick);
  return s?.letters.find((l) => l.char === c) ?? s?.letters[s.unlocked - 1] ?? null;
}

/** turnOf is how many letters open up to and with this one, 0 for one that is open. */
export function turnOf(l: Letter): number {
  const s = app.learn;
  return !s || l.open ? 0 : s.letters.indexOf(l) - s.unlocked + 1;
}

/** slipsOf says which keys are hit instead of a letter, the most frequent first; "" for none. */
export function slipsOf(char: string): string {
  const keys = (app.learn?.confusions ?? [])
    .filter((c) => c.want === char)
    .map((c) => `${c.typed.toUpperCase()} ${c.n}×`);
  return keys.length ? `${T.letter.instead(char)}: ${keys.join(", ")}.` : "";
}

/** pressed: the letter was typed before, or is in the round being typed. */
export const pressed = (l: Letter) => l.count > 0 || !!app.liveLetters[l.char];

/** liveLevel is a letter's accuracy while a round is typed, counted on as the server counts it (its last presses, a
 * few misses added) with the round's presses after the saved ones; the saved level replaces it when the round is in.
 * A letter never typed starts from its first presses, not from a 0. Whole percents, rounded down as the server's are,
 * so what shows it is drawn again only when the number changes, and a letter short of the mark never shows it. */
export function liveLevel(letter: Letter, s: Pick<LearnStats, "accWindow" | "accPrior"> | null = app.learn): number {
  const [right = 0, all = 0] = app.liveLetters[letter.char] ?? [];
  const accuracy = !!s && s.accWindow > 0;
  if (!all) return accuracy ? Math.floor(letter.level) : Math.round(letter.level);
  if (!accuracy) {
    // the level is no accuracy (every letter open): the round's presses weigh in more the more there are
    const w = all / (all + 20);
    return Math.round(letter.level * (1 - w) + (right / all) * 100 * w);
  }
  const before = Math.min(letter.count, s.accWindow);
  const hits = (letter.level / 100) * (before + s.accPrior);
  // the window keeps the last presses: the round's push the oldest saved ones out
  const kept = Math.max(0, Math.min(before, s.accWindow - all));
  const fresh = Math.min(all, s.accWindow);
  const typed = before > 0 ? hits * (kept / before) : 0;
  return Math.floor(((typed + right * (fresh / all)) / (kept + fresh + s.accPrior)) * 100);
}

/** A first streak has this many words to go for. */
const FIRST_STREAK = 10;

/** streakBar is the space bar while the user types: the words in a row without a mistake, on their way to the most there
 * ever were. */
export function streakBar(): Space {
  const { now, best } = app.streak;
  return { fill: Math.min(1, now / Math.max(best, FIRST_STREAK)), label: T.streak(now, best) };
}

/** ripe says that the next letter would open if the round ended now: the newest one is at the mark, and no other is under
 * the slip line (engine.NextUnlocked). */
export function ripe(s: LearnStats | null = app.learn): boolean {
  const newest = s?.letters[s.unlocked - 1];
  if (!s || !newest || s.unlocked === s.letters.length || liveLevel(newest, s) < s.mastery) return false;
  return s.letters.slice(0, s.unlocked).every((l) => liveLevel(l, s) >= s.slip);
}

/** So many words a round has at least before a letter that is ready ends it: the page counts a letter's old mistakes only
 * roughly, and where the server disagrees it is not asked again at every word. */
const LEAST_WORDS = 6;

export function learnSource(): Source {
  const stream = new LetterStream("learn", "", 0, app.learnPick);
  return {
    mode: "learn",
    length: () => ({ kind: "words", n: ROUND_WORDS }),
    flows: (r) => r.wordsTyped >= ROUND_WORDS || (r.wordsTyped >= LEAST_WORDS && ripe()),
    start: (recent) => stream.start(recent),
    next: (k, r) => stream.next(k, r, Number.MAX_SAFE_INTEGER),
    async finish(r) {
      const by = learnTarget()?.char ?? "";
      const round = stream.result(r, `words-${ROUND_WORDS}`);
      const res = await stream.send<LearnResult>(round);
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshStats().catch(() => toast(T.server));
      app.leans.learn.focus = app.learnPick; // the finished round's letter: the stats name the next one's
      const result: RoundResult = {
        round,
        changes: [],
        pairs: [],
        opened: res.newLetter ? { letter: res.newLetter, by } : undefined,
      };
      const finish = app.learn?.letters.every((l) => l.open) ?? false;
      if (res.newLetter && finish) return { result, next: { show: "finish" } };
      // a typist who types already hears once that Learn starts from zero, and where their speed is trained
      if (res.skilled && !app.offered && !finish) {
        app.offered = true;
        keep("offered", true);
        return { result, next: { show: "skilled" } };
      }
      return { result, next: null };
    },
  };
}
