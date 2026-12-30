// Learn: the letters, one by one. Every open letter has an accuracy of 0 to 100 %, which the presses of a round move while
// it is typed (Path.svelte): a right one only if it was in the typist's own tempo (Tempo.svelte). A letter that got to 100
// is mastered.
// Once all the open ones are, the next round is a check: a race with a second caret on a few lives, and it opens the next
// letter (Opened.svelte).

import { get } from "../core/api";
import type { Check, LearnResult, LearnStats, Letter, Sample } from "../core/api-types";
import { fingerOf } from "../core/keys";
import { app } from "../core/state.svelte";
import { keep } from "../core/stored";
import { T } from "../core/texts.svelte";
import { statsOf } from "../core/today";
import { toast } from "../ui/messages.svelte";
import { LetterStream } from "./letters";
import { changeText } from "./look";
import { refreshStats } from "./refresh";
import { type Change, msPerKey, type News, type RoundResult } from "./result";
import { type Length, lengthId, type Source } from "./source";

/** slipsOf says which keys are hit instead of a letter, the most frequent first; "" for none. */
export function slipsOf(char: string): string {
  const keys = (app.learn?.confusions ?? [])
    .filter((c) => c.want === char)
    .map((c) => `${c.typed.toUpperCase()} ${c.n}×`);
  return keys.length ? `${T.letter.instead(char)}: ${keys.join(", ")}.` : "";
}

type Rules = Pick<LearnStats, "letters" | "gain" | "loss" | "tempo" | "slip">;

/** Mark is how a letter stands: its accuracy in %, and whether it is mastered. */
export interface Mark {
  level: number;
  done: boolean;
}

/** inkOf is the colour of a letter that counted: its finger's, dark or light enough to be read. */
export const inkOf = (char: string) => `oklch(from ${app.layout?.fingers[fingerOf(char)]?.color} var(--lit-ink))`;

const FIRST_MS = 400; // a press at 30 wpm

/** Press is what one press did for its letter. */
export interface Press {
  char: string;
  miss: boolean;
  /** it filled the letter's key further */
  counts: boolean;
  /** the letter was still to master: only such presses are shown */
  fills: boolean;
  /** how fast it was: 1 at the slowest that counts (at FIRST_MS while any does), 2 twice as fast; 0 where nobody knows */
  pace: number;
}

/** marksAfter is each letter after these presses, and what each of them did: counted as the server does when the round is
 * saved (engine.Apply, engine.Update). A right press adds only in tempo: no slower than the server says. */
export function marksAfter(s: Rules, presses: Sample[]): { marks: Record<string, Mark>; presses: Press[] } {
  const marks = Object.fromEntries(s.letters.map((l): [string, Mark] => [l.char, { level: l.level, done: l.done }]));
  const open = new Set(s.letters.filter((l) => l.open).map((l) => l.char));
  const out = presses.map(({ char, errors, ms }, i): Press => {
    const limit = s.tempo[char]?.[presses[i - 1]?.char === " " ? "start" : "inside"] ?? 0;
    const miss = errors > 0;
    const inTempo = i === 0 || !limit || (ms > 0 && ms <= limit); // nothing stands before the first press to time it from
    const pace = i === 0 ? 1 : ms > 0 ? (limit || FIRST_MS) / ms : 0;
    const was = marks[char];
    if (!was) return { char, miss, counts: false, fills: false, pace };
    const level = miss ? Math.max(0, was.level - s.loss) : Math.min(100, was.level + (inTempo ? s.gain : 0));
    marks[char] = { level, done: level === 100 || (was.done && level >= s.slip) };
    return { char, miss, counts: !miss && inTempo, fills: open.has(char) && !was.done, pace };
  });
  return { marks, presses: out };
}

type Aim = Pick<LearnStats, "letters">;

/** toMaster is the letters a round is there to master: the one picked, else every open one that is not mastered yet. None
 * for a letter already mastered and once Learn is finished: then a round is only practice. */
export const toMaster = (s: Aim, pick: string): Letter[] =>
  s.letters.filter((l) => l.open && !l.done && (!pick || !isOpen(s, pick) || l.char === pick));

const isOpen = (s: Aim, char: string) => s.letters.some((l) => l.open && l.char === char);

/** A round of Learn has no length to choose. It goes on until its letters are mastered: at least LEAST words, or it would
 * say nothing of the typist, and MOST at the most. A round with nothing to master has DRILL words. */
const LEAST = 10;
const MOST = 30;
const DRILL = 15;

/** reached is whether a round has done what it was there for. */
export function reached(s: Rules, pick: string, presses: Sample[], words: number): boolean {
  const aim = toMaster(s, pick);
  if (!aim.length || words < LEAST) return false;
  const { marks } = marksAfter(s, presses);
  // the ones mastered before must have stayed so, or no letter opens; a letter picked is a round of its own
  const all = pick && isOpen(s, pick) ? aim : s.letters.filter((l) => l.open);
  return all.every((l) => marks[l.char]?.done);
}

const done = (s: LearnStats, char: string) => !!s.letters.find((l) => l.char === char)?.done;

/** checkOf is the check that opens the next letter, when it is what comes next: a letter picked by hand comes before it. */
export const checkOf = (s: LearnStats | null, pick: string): Check | null =>
  s?.check.ready && !(pick && isOpen(s, pick)) ? s.check : null;

/** missesOf is how many presses of a round were wrong at first, as its lives are counted. */
export const missesOf = (presses: Sample[]) => presses.filter((p) => p.errors).length;

/** checkNews is why the last round, a check, opened no letter. */
export function checkNews(landed: RoundResult | null): News | null {
  const lost = landed?.changes.find((c) => c.kind === "lost");
  return lost ? { text: changeText(lost) } : null;
}

export function learnSource(): Source {
  const pick = app.learnPick;
  // what the round on the screen is, set when it starts: what is left to do changes with every round
  let check: Check | null = null;
  let stream = new LetterStream("learn", "", 0, pick);
  const length = (): Length => ({
    kind: "words",
    n: check ? check.words : !app.learn || toMaster(app.learn, pick).length ? MOST : DRILL,
  });
  return {
    mode: "learn",
    holds: "cut",
    length,
    async start() {
      // on a fresh page the first text may be asked for before the stats have come, and they say if it is a check
      app.learn ??= await get<LearnStats>(statsOf("learn"));
      check = checkOf(app.learn, pick);
      stream = new LetterStream("learn", check ? "check" : "", 0, pick);
      return stream.start();
    },
    next: (k, r) => stream.next(k, r, length().n),
    enough: (r, word) =>
      check
        ? r.misses() >= check.lives
        : word && !!app.learn && reached(app.learn, pick, r.typedSamples(), r.wordsTyped),
    lit(r) {
      if (check || !app.learn) return [];
      const { presses } = marksAfter(app.learn, r.typedSamples());
      let n = 0; // a place left out has no press
      return r.samples.map((s) => {
        const press = s && presses[n++];
        return press?.counts && press.fills ? inkOf(press.char) : "";
      });
    },
    race() {
      const each = check?.wpm && msPerKey(check.wpm);
      return each ? { at: (ms) => ms / each } : null;
    },
    async finish(r) {
      const round = stream.result(r, lengthId(length()));
      const changes: Change[] = [];
      if (check) {
        const misses = missesOf(round.keys);
        // out of lives, or the other caret was at the end first
        if (misses >= check.lives) changes.push({ kind: "lost", misses });
        else if (r.pos < r.endAt) changes.push({ kind: "lost" });
        round.struck = changes.length > 0;
      }
      const res = await stream.send<LearnResult>(round);
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshStats().catch(() => toast(T.server));
      // a typist who types already hears once that Learn starts from zero, and where their speed is trained
      const skilled = !!res.skilled && !app.offered && !res.finished;
      if (skilled) {
        app.offered = true;
        keep("offered", true);
      }
      // the next round is about the new letter. A letter picked by hand is let go once it is mastered, or no check would come
      // and Learn would stay with it for good; with every letter mastered there is nothing it holds back
      if (
        res.newLetter ||
        (pick && app.learn && done(app.learn, pick) && (app.learn.check.ready || toMaster(app.learn, "").length))
      )
        app.setPick("");
      return {
        result: { round, changes, pairs: [] },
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
