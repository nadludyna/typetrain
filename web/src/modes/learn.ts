// Learn: accuracy. Letters open one at a time; a round is 30 words.

import { get } from "../core/api";
import type { LearnResult, LearnStats, Letter } from "../core/api-types";
import { app } from "../core/state.svelte";
import { keep } from "../core/stored";
import { T } from "../core/texts.svelte";
import { toast } from "../ui/messages.svelte";
import { LetterStream, ROUND_WORDS } from "./letters";
import { measures } from "./result";
import type { Source } from "./source";

export async function refreshLearn() {
  app.learn = await get<LearnStats>("/api/learn/stats");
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

/** ringFill is the progress of a letter to the mastery mark, 0 to 1, counted from ringFrom: accuracy starts high, so
 * counting from 0 would show every letter as nearly done. */
export function ringFill(level: number, s: Pick<LearnStats, "ringFrom" | "mastery">): number {
  const way = s.mastery - s.ringFrom;
  return way > 0 ? Math.min(1, Math.max(0, (level - s.ringFrom) / way)) : 1;
}

/** A letter's level is its accuracy while letters are still opening; with all of them open the server counts the speed
 * in as well (no accWindow), and the number is called mastery. */
const isAccuracy = () => app.learn?.accWindow !== 0;
export const levelName = () => (isAccuracy() ? T.result.accuracy : T.letter.mastery);
const said = (level: number) => (isAccuracy() ? T.letter.accuracy(level) : T.letter.mastered(level));

/** learnNote says what a letter's level is for, in words. The newest letter opens the next at the mark (no other letter
 * is under the slip line then, or it would be in work); an older one, or one of the first lesson's, takes the rounds
 * until it reaches the mark; one picked by hand, or the last, says only its level. */
export function learnNote(l: Letter, level: number): string {
  const s = app.learn;
  const t = learnTarget();
  const name = l.char.toUpperCase();
  const only = `${name}: ${said(level)}.`;
  if (!s || l !== t?.letter || l.char === app.learnPick) return only;
  // no press of it yet: an invitation, not a zero
  const next = t.holding ? "" : (t.next?.char.toUpperCase() ?? "");
  if (l.count === 0 && !app.liveLetters[l.char]) return T.letter.noteNew(name, s.mastery, next);
  if (t.holding) return level < s.mastery ? T.letter.noteHold(name, said(level), s.mastery) : only;
  return next ? T.letter.noteTip(name, said(level), s.mastery, next) : only;
}

/** openNote says how many letters are open, and where to go once all of them are. */
export function openNote(): string {
  const s = app.learn;
  if (!s) return "";
  if (s.unlocked >= s.letters.length) return `${T.stats.allOpen}. ${T.stats.toPractice}`;
  return T.letter.openOf(s.unlocked, s.letters.length);
}

/** learnCount is the space bar of Learn's stats: the open letters, and in its tip how often Learn was finished and
 * started over. */
export function learnCount() {
  const s = app.learn;
  if (!s) return undefined;
  const all = s.letters.length;
  const tip = [
    s.unlocked === all ? openNote() : "",
    s.finished ? T.stats.finished(s.finished) : "",
    s.restarts ? T.stats.restarts(s.restarts) : "",
  ];
  return {
    fill: s.unlocked / all,
    label: T.letter.openOf(s.unlocked, all),
    tip: tip.filter(Boolean).join(" · ") || undefined,
  };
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
      const res = await stream.send<LearnResult>(r, `words-${ROUND_WORDS}`);
      const before = app.learn?.letters ?? [];
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshLearn().catch(() => toast(T.server));
      // the saved levels hold the round's presses now: counted on again, a card that holds the next round back would
      // show every letter the round typed higher than it is
      app.liveLetters = {};
      // the round's numbers over the next round's text, until its first key; a letter it opened is a card
      const s = app.learn;
      const result = {
        measures: measures(
          ["accuracy", "speed"],
          { accuracy: r.accuracy(), speed: r.wpm(), steadiness: null },
          s?.history.rounds ?? [],
          s?.mastery,
        ),
        changes: [],
        tired: s?.tired ?? false,
        words: r.wordSpeeds(),
        pairs: [],
        // the letters whose mastery the round moved, with the change: a letter it left where it was says nothing new
        letters: (s?.letters ?? []).flatMap((l) => {
          const was = before.find((b) => b.char === l.char);
          const d = was && l.count > was.count ? Math.floor(l.level) - Math.floor(was.level) : 0;
          return d ? [{ char: l.char, now: Math.floor(l.level), d }] : [];
        }),
      };
      const finish = s?.letters.every((l) => l.open) ?? false;
      if (res.newLetter) return { show: "strip", result, next: { show: "letter", letter: res.newLetter, finish } };
      // a typist who types already hears once that Learn starts from zero, and where their speed is trained
      if (res.skilled && !app.offered) {
        app.offered = true;
        keep("offered", true);
        return { show: "strip", result, next: { show: "skilled" } };
      }
      return { show: "strip", result, next: null };
    },
  };
}
