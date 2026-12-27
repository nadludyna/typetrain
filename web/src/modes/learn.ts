// Learn: accuracy. Letters open one at a time; a round is 30 words.

import type { LearnResult, LearnStats, Letter } from "../core/api-types";
import { app } from "../core/state.svelte";
import { keep } from "../core/stored";
import { T } from "../core/texts.svelte";
import type { Space } from "../typing/boardState.svelte";
import { toast } from "../ui/messages.svelte";
import { LetterStream, ROUND_WORDS } from "./letters";
import { refreshStats } from "./refresh";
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

/** learnTarget is the letter this round leans on, the letter that opens next, and whether an older letter holds that
 * back. An older letter comes into focus under the slip line, and the server keeps it there until it is back at the
 * mastery mark (engine.FocusLetter), not just over the slip line. In the first lesson the lowest letter has the focus:
 * it may be the newest while another is under that line too, and no letter opens then (engine.NextUnlocked). With every
 * letter open each round leans on the lowest one. */
export function learnTarget(
  s: Pick<LearnStats, "letters" | "unlocked" | "focus" | "slip"> | null = app.learn,
  pick = app.leans.learn.focus,
): { letter: Letter; next: Letter | undefined; holding: boolean } | null {
  const newest = s?.letters[s.unlocked - 1];
  if (!s || !newest) return null;
  const c = learnFocus(s, pick);
  const letter = s.letters.find((l) => l.char === c) ?? newest;
  const next = s.letters[s.unlocked];
  const slipped = s.letters.slice(0, s.unlocked - 1).some((l) => l.level < s.slip);
  return { letter, next, holding: letter !== newest || (!!next && slipped) };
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

/** A letter's level is its accuracy while letters are still opening; with all of them open the server counts the speed
 * in as well (no accWindow), and the number is called mastery. */
export const isAccuracy = () => app.learn?.accWindow !== 0;
export const levelName = () => (isAccuracy() ? T.result.accuracy : T.letter.mastery);
/** levelText is a level with its name, in the word order of the language. */
export const levelText = (level: number) => (isAccuracy() ? T.letter.accuracy(level) : T.letter.mastered(level));

/** learnNote says what a letter's level is for, in words. The newest letter opens the next at the mark, where no other
 * is under the slip line; else the letter in work takes the rounds until it reaches the mark. One picked by hand, the
 * last, or any with every letter open says only its level. Before the first round no letter is newer than another: it
 * speaks of them all. */
export function learnNote(l: Letter, level: number): string {
  const s = app.learn;
  const t = learnTarget();
  const name = l.char.toUpperCase();
  const only = `${name}: ${levelText(level)}.`;
  if (!s || l !== t?.letter || l.char === app.learnPick) return only;
  // no press of it yet: an invitation, not a zero
  const next = t.holding ? "" : (t.next?.char.toUpperCase() ?? "");
  const first = isAccuracy() && s.letters.every((x) => !x.count);
  if (!pressed(l) && first) return T.letter.noteFirst(s.unlocked, s.mastery);
  if (!pressed(l))
    return isAccuracy() ? T.letter.noteNew(name, s.mastery, next) : T.letter.noteNewLast(name, s.mastery);
  if (t.holding) return t.next && level < s.mastery ? T.letter.noteHold(name, levelText(level), s.mastery) : only;
  return next ? T.letter.noteTip(name, levelText(level), s.mastery, next) : only;
}

/** learnBar is the space bar before a round: the train at its start, and in words the letter the round is for. */
export function learnBar(): Space | null {
  const letter = learnTarget()?.letter;
  return letter ? { fill: 0, label: learnNote(letter, liveLevel(letter)).replace(/\.$/, "") } : null;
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
    cars: all,
    label: T.letter.openOf(s.unlocked, all),
    tip: tip.filter(Boolean).join(" · ") || undefined,
  };
}

export function learnSource(): Source {
  const stream = new LetterStream("learn", "", 0, app.learnPick);
  return {
    mode: "learn",
    length: () => ({ kind: "words", n: ROUND_WORDS }),
    start: () => stream.start(),
    next: (k, r) => stream.next(k, r, ROUND_WORDS),
    async finish(r) {
      const round = stream.result(r, `words-${ROUND_WORDS}`);
      const res = await stream.send<LearnResult>(round);
      const before = app.learn?.letters ?? [];
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshStats().catch(() => toast(T.server));
      app.leans.learn.focus = app.learnPick; // the finished round's letter: the stats name the next one's
      // the round's numbers over the next round's text, until its first key; a letter it opened is a card
      const s = app.learn;
      const result = {
        round,
        changes: [],
        pairs: [],
        // the letters whose mastery the round moved, with the change: a letter it left where it was says nothing new
        letters: (s?.letters ?? []).flatMap((l) => {
          const was = before.find((b) => b.char === l.char);
          const d = was && l.count > was.count ? Math.floor(l.level) - Math.floor(was.level) : 0;
          return d ? [{ char: l.char, d }] : [];
        }),
      };
      const finish = s?.letters.every((l) => l.open) ?? false;
      // a typist who types already hears once that Learn starts from zero, and where their speed is trained: before a new
      // letter, as their every round opens one
      if (res.skilled && !app.offered && !finish) {
        app.offered = true;
        keep("offered", true);
        return { result, next: { show: "skilled" } };
      }
      if (res.newLetter) return { result, next: { show: "letter", letter: res.newLetter, finish } };
      return { result, next: null };
    },
  };
}
