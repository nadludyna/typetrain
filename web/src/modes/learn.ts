// Learn: the letters, one by one. Every open letter has an accuracy of 0 to 100 %, which the presses of a round move while
// it is typed: a right one halfway up at any speed, and from there only in the typist's own tempo. At 100 the letter is
// mastered. A round is about one letter and ends when it is.
// Once all the open ones are mastered comes a check: a few mixed words, with nothing on the keyboard of the page to lean
// on. A round that leans on one letter makes it look better learnt than it is (Simon and Bjork, 2001), and with the keys
// in sight nobody knows if the fingers find them alone. It has no limit of time or mistakes: if every letter is still
// mastered at its end, it opens the next one, and the next round is about
// that: the row over the text, the text, the line under it and the board all show it, so no card stops the typist to say so.

import { get } from "../core/api";
import type { LearnResult, LearnStats, Sample } from "../core/api-types";
import { fingerOf } from "../core/keys";
import { app } from "../core/state.svelte";
import { keep } from "../core/stored";
import { T } from "../core/texts.svelte";
import { statsOf } from "../core/today";
import { toast } from "../ui/messages.svelte";
import { LetterStream } from "./letters";
import { changeText } from "./look";
import { marks } from "./marks.svelte";
import { refreshStats } from "./refresh";
import type { Change, News, RoundResult } from "./result";
import { type Length, lengthId, type Source } from "./source";

type Rules = Pick<LearnStats, "letters" | "gain" | "loss" | "slowTo" | "tempo" | "slip">;

/** Mark is how a letter stands: its accuracy in %, and whether it is mastered. */
export interface Mark {
  level: number;
  done: boolean;
}

/** inkOf is the colour of a letter that counted: its finger's, dark or light enough to be read. */
export const inkOf = (char: string) => `oklch(from ${app.layout?.fingers[fingerOf(char)]?.color} var(--lit-ink))`;
/** aimInkOf is the same colour as quiet as the text to come. */
const aimInkOf = (char: string) => `oklch(from ${app.layout?.fingers[fingerOf(char)]?.color} var(--aim-ink))`;

/** Press is what one press did for its letter. */
export interface Press {
  char: string;
  miss: boolean;
  /** it filled the letter's key further */
  counts: boolean;
  /** for one that was right but too slow to count, how near it came to the tempo, 0 to 1; else 0 */
  short: number;
}

/** marksAfter is each letter after these presses, and what each of them did: counted as the server does when the round is
 * saved (engine.Apply, engine.Update). A right press fills the letter up to slowTo at any speed, and on to 100 only in tempo: no
 * slower than the server says. */
export function marksAfter(s: Rules, presses: Sample[]): { marks: Record<string, Mark>; presses: Press[] } {
  const marks = Object.fromEntries(s.letters.map((l): [string, Mark] => [l.char, { level: l.level, done: l.done }]));
  const out = presses.map(({ char, errors, ms }, i): Press => {
    const limit = s.tempo[char]?.[presses[i - 1]?.char === " " ? "start" : "inside"] ?? 0;
    const miss = errors > 0;
    const inTempo = i === 0 || !limit || (ms > 0 && ms <= limit); // nothing stands before the first press to time it from
    const was = marks[char];
    if (!was) return { char, miss, counts: false, short: 0 };
    const level = miss
      ? Math.max(0, was.level - s.loss)
      : Math.max(was.level, Math.min(inTempo ? 100 : s.slowTo, was.level + s.gain));
    marks[char] = { level, done: level === 100 || (was.done && level >= s.slip) };
    const counts = !miss && (inTempo || level > was.level);
    return { char, miss, counts, short: miss || counts || ms <= 0 ? 0 : limit / ms };
  });
  return { marks, presses: out };
}

/** A round of Learn has no length to choose. It goes on until its letter is mastered: at least LEAST words, or it would be
 * over as soon as begun, and MOST at the most. One about a letter that is mastered already has DRILL words. */
const LEAST = 5;
const MOST = 30;
const DRILL = 15;

/** drills is whether a round about this letter has nothing to master. */
const drills = (s: Pick<LearnStats, "letters">, letter: string) => !!s.letters.find((l) => l.char === letter)?.done;

/** reached is whether a round about this letter has done what it was there for. */
export const reached = (s: Rules, letter: string, presses: Sample[], words: number): boolean =>
  words >= LEAST && !drills(s, letter) && !!marksAfter(s, presses).marks[letter]?.done;

/** learnNews is the letter that the last round opened or mastered, or which ones slipped in a check. That one only got better its number shows. */
export function learnNews(landed: RoundResult | null): News | null {
  const change = landed?.changes[0];
  return change ? { text: changeText(change) } : null;
}

export function learnSource(): Source {
  let stream = new LetterStream("learn", "");
  // what the round on the screen is, not the next one: the stats may be of the next already
  const checking = () => !!marks.aim?.check;
  const about = () => (checking() ? "" : (marks.aim?.letter ?? ""));
  const length = (): Length => ({
    kind: "words",
    n: !app.learn ? MOST : checking() ? app.learn.check.words : drills(app.learn, about()) ? DRILL : MOST,
  });
  return {
    mode: "learn",
    holds: "cut",
    length,
    async start() {
      // on a fresh page the first text may be asked for before the stats have come, and they say if it is a check
      app.learn ??= await get<LearnStats>(statsOf("learn"));
      const { ready } = app.learn.check;
      stream = new LetterStream("learn", ready ? "check" : "");
      const first = await stream.start();
      marks.aim = ready
        ? { letter: app.learn.letters[app.learn.unlocked]?.char ?? "", check: true }
        : { letter: first.focus, check: false };
      return first;
    },
    next: (k, r) => stream.next(k, r, length().n),
    enough: (r) => !checking() && !!app.learn && reached(app.learn, about(), r.typedSamples(), r.wordsTyped),
    lit(r) {
      if (checking() || !app.learn) return [];
      const { presses } = marksAfter(app.learn, r.typedSamples());
      let n = 0; // a place left out has no press
      return r.samples.map((s) => {
        const press = s && presses[n++];
        return press?.counts && press.char === about() ? inkOf(press.char) : "";
      });
    },
    aim() {
      const letter = about();
      return letter ? { letter, ink: aimInkOf(letter) } : null;
    },
    async finish(r) {
      const round = stream.result(r, lengthId(length()));
      const changes: Change[] = [];
      const check = checking();
      const char = about();
      const open = app.learn?.letters.filter((l) => l.open) ?? [];
      const after = app.learn ? marksAfter(app.learn, round.keys).marks : {};
      const slipped = open.filter((l) => l.done && !after[l.char]?.done).map((l) => l.char);
      const letter = () => app.learn?.letters.find((l) => l.char === char);
      const before = letter();
      const res = await stream.send<LearnResult>(round);
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshStats().catch(() => toast(T.server));
      if (check && !res.newLetter) {
        changes.push({ kind: "lost", letters: slipped });
        // nobody is held up for long: the next check shows where these are, the one after it hides nothing
        marks.setHints(marks.hints.length ? open.map((l) => l.char) : slipped);
      } else if (check) marks.setHints([]);
      if (res.newLetter) changes.push({ kind: "opened", letter: res.newLetter });
      if (before && !before.done && letter()?.done) changes.push({ kind: "mastered", letter: char });
      // a typist who types already hears once that Learn starts from zero, and where their speed is trained
      const skilled = !!res.skilled && !app.offered && !res.finished;
      if (skilled) {
        app.offered = true;
        keep("offered", true);
      }
      return {
        result: { round, changes },
        next: res.finished ? { show: "finish" } : skilled ? { show: "skilled" } : null,
      };
    },
  };
}
