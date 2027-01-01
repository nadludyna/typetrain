// One round as it is typed, with no screen: the text, where the typist is,
// what each position became and the press measured there. The typing screen
// draws it; the tests drive it with times of their own.
//
// A word with a mistake comes back at the end of the text, until it is typed right: so a round is over when each of its
// words has been right once.
//
// The rules: typing never stops on a mistake (a wrong letter turns red and
// the caret moves on); space in the middle of a word skips its rest; letters
// typed where a space belongs are extra; Backspace goes back inside the word,
// and at most one word back. Every typed position keeps one sample: its
// errors (a mistake fixed with Backspace still counts) and the time from the
// previous press to its first press. The first press of a round, after a
// Backspace and after a pause is not timed (0).

import type { Sample } from "./api-types";

export const Mark = { Untyped: 0, Right: 1, Wrong: 2, Skipped: 3 } as const;
export type Mark = (typeof Mark)[keyof typeof Mark];

/** Called when a position's mark or the extra letters after a word change. */
export interface Draw {
  /** slip: the letter typed there instead, "" where the right one is or none was; clean: no mistake was made there */
  mark(i: number, m: Mark, slip: string, clean: boolean): void;
  extras(at: number, letters: string[]): void;
}

/** What a press did. */
export interface Typed {
  portionDone: number; // the portion whose last word was finished, -1 for none
  roundDone: boolean; // the round's last word was finished
  taken: boolean; // the key counted; a space at a word's start does not
}

/** A letter of a word that had a mistake, and whether the mistake was in it; or the letter typed after the word, where its
 * space belongs. */
export interface Flaw {
  char: string;
  bad: boolean;
  /** not a letter of the word */
  extra?: true;
}

/** A word that came back: where it was typed with a mistake, and where it stands again. */
export interface Back {
  from: number;
  to: number;
  word: string;
}

/** How fast one word was typed. */
export interface Pace {
  word: string;
  /** 0 where nothing in it was timed */
  wpm: number;
  /** typed without a mistake */
  clean: boolean;
  /** Keep a first-attempt miss even after a successful correction. */
  retried?: boolean;
}

const MAX_EXTRA = 10;

interface Portion {
  start: number;
  end: number; // the position of the space after its last word
}

export class Round {
  text = "";
  pos = 0;
  marks: Mark[] = [];
  slips: string[] = []; // the letter typed instead of the right one, "" for none
  samples: (Sample | null)[] = [];
  portions: Portion[] = [];
  wordsTyped = 0;
  wordsLoaded = 0;
  /** The position after the round's last letter, -1 until the words are there. */
  endAt = -1;

  startTime: number | null = null;
  lastTime: number | null = null; // the last letter or space: where the next press is timed from
  lastKey: number | null = null; // the last key of any kind, Backspace too: how long the typist has been still
  presses = 0;
  rightPresses = 0;
  rightChars = 0;
  perSecond: number[] = [];

  /** the letters typed where a space belongs, by its position */
  extraLetters = new Map<number, string[]>();
  /** Where the words that came back begin, -1 while none has. */
  backFrom = -1;
  /** The letters that words were chosen for after a stumble, by their positions. */
  chosen = new Set<number>();
  /** The words that came back last. */
  cameBack: Back[] = [];
  /** For each word that came back, which of the round's words it is. */
  private slots: number[] = [];
  private passFrom = 0; // where the words not yet asked for again begin
  private ends = new Set<number>(); // the spaces between the end of the text and the words that came back after it

  private untimed = false;
  private pausedAt: number | null = null;
  private backWord = -1;

  constructor(
    public draw: Draw, // another one once a round kept while its mode was away is shown again
    private words = 0, // how many words it has; 0 while there is no text yet
  ) {}

  /** append adds portions of words to the text, each followed by a space. The last word was chosen for these letters. */
  append(portions: string[][], letters = "") {
    for (const portion of portions) {
      // the server sends whole portions: the words past the round's last one are left out
      const words = this.words ? portion.slice(0, this.words - this.wordsLoaded) : portion;
      if (!words.length) continue;
      const start = this.text.length;
      const body = words.join(" ");
      this.text += `${body} `;
      for (let i = start; i < this.text.length; i++) {
        this.marks.push(Mark.Untyped);
        this.slips.push("");
        this.samples.push(null);
      }
      this.portions.push({ start, end: start + body.length });
      this.wordsLoaded += words.length;
      if (this.words && this.wordsLoaded >= this.words) this.endAt = start + body.length;
    }
    const at = letters ? this.text.indexOf(letters, this.wordStart(this.text.length - 1)) : -1;
    if (at >= 0) for (let i = at; i < at + letters.length; i++) this.chosen.add(i);
  }

  get done(): boolean {
    return this.pos >= this.text.length;
  }

  wordStart(i: number) {
    while (i > 0 && this.text[i - 1] !== " ") i--;
    return i;
  }

  wordEnd(i: number) {
    while (i < this.text.length && this.text[i] !== " ") i++;
    return i;
  }

  /** type is one press of ch, a letter of the alphabet or a space, at now (ms). */
  type(ch: string, now: number): Typed {
    const out: Typed = { portionDone: -1, roundDone: false, taken: false };
    const expected = this.text[this.pos];
    if (expected === undefined) return out;
    if (ch === " " && expected !== " " && this.pos === this.wordStart(this.pos)) return out;
    out.taken = true;
    if (this.pausedAt !== null) this.resume(now);
    if (this.startTime === null) this.startTime = now;
    this.presses++;
    const second = Math.floor((now - this.startTime) / 1000);
    this.perSecond[second] = (this.perSecond[second] ?? 0) + 1;

    if (expected === " " && ch !== " ") {
      this.record(this.pos, true, now, ch);
      const list = this.extraLetters.get(this.pos) ?? [];
      // the last one is the one on the screen, so a full list gives up the one before it
      if (list.length === MAX_EXTRA) list.pop();
      list.push(ch);
      this.extraLetters.set(this.pos, list);
      this.draw.extras(this.pos, [...list]);
    } else {
      if (ch === " " && expected !== " ") {
        const end = this.wordEnd(this.pos);
        this.presses += end - this.pos;
        while (this.pos < end) this.setMark(this.pos++, Mark.Skipped);
      }
      const ok = ch === this.text[this.pos];
      this.record(this.pos, !ok, now, ch);
      this.setMark(this.pos, ok ? Mark.Right : Mark.Wrong, ok ? "" : ch);
      if (ok) this.rightPresses++;
      const space = this.text[this.pos] === " ";
      if (space) {
        this.leaveBackWord();
        this.wordsTyped++;
      }
      this.pos++;
      const at = this.pos - 1;
      // at the last letter, or at the space that leaves the rest of the last word out
      const ended = this.endAt >= 0 && (space ? at : this.pos) === this.endAt;
      const more = ended && this.comeBack();
      if (space && ended) out.roundDone = !more;
      else if (space) out.portionDone = this.portions.findIndex((p) => p.end === at);
      else if (ended && !more) {
        this.wordsTyped++;
        out.roundDone = true;
      }
    }
    this.lastTime = this.lastKey = now;
    this.untimed = false;
    return out;
  }

  /** comeBack puts the words just typed with a mistake at the end of the text again; false for none. */
  private comeBack(): boolean {
    const back: Back[] = [];
    const first = this.text.slice(0, this.passFrom).split(" ").length - 1;
    const slots: number[] = [];
    for (let from = this.passFrom, n = first; from < this.endAt; n++) {
      const end = this.wordEnd(from);
      if (!this.cleanWord(from, end)) {
        back.push({ from, to: 0, word: this.text.slice(from, end) });
        slots.push(this.slotOf(n));
      }
      from = end + 1;
    }
    if (!back.length) return false;
    this.ends.add(this.endAt);
    this.passFrom = this.text.length;
    if (this.backFrom < 0) this.backFrom = this.passFrom;
    this.slots.push(...slots);
    for (const one of back) {
      one.to = this.text.length;
      this.text += `${one.word} `;
    }
    this.cameBack = back;
    for (let i = this.passFrom; i < this.text.length; i++) {
      this.marks.push(Mark.Untyped);
      this.slips.push("");
      this.samples.push(null);
    }
    this.endAt = this.text.length - 1;
    return true;
  }

  /** slotOf is which of the round's words the n-th word of the text is. */
  private slotOf = (n: number) => (n < this.wordsLoaded ? n : (this.slots[n - this.wordsLoaded] ?? n));

  private cleanWord(from: number, end: number) {
    for (let i = from; i <= end; i++) {
      const s = this.samples[i];
      if (s ? s.errors > 0 : i < end) return false;
    }
    return true;
  }

  /** backspace takes back one letter, or with whole the word so far, at now (ms). */
  backspace(whole: boolean, now: number) {
    if (this.startTime === null) return;
    if (this.pausedAt !== null) this.resume(now);
    this.lastKey = now;
    if (this.pos === this.wordStart(this.pos)) {
      const space = this.pos - 1;
      if (space < 0 || this.backWord >= 0) return;
      this.setMark(space, Mark.Untyped);
      this.pos = space;
      while (this.pos > 0 && this.marks[this.pos - 1] === Mark.Skipped) this.setMark(--this.pos, Mark.Untyped);
      this.backWord = this.wordStart(space);
      this.wordsTyped--;
      if (whole) this.clearWord();
    } else if (whole) {
      this.clearWord();
    } else if (this.extraLetters.get(this.pos)?.length) {
      const list = this.extraLetters.get(this.pos) ?? [];
      list.pop();
      this.draw.extras(this.pos, [...list]);
    } else {
      this.setMark(--this.pos, Mark.Untyped);
    }
    this.untimed = true;
  }

  /** pause stops the clock at since; the next press takes the time away out. */
  pause(since: number) {
    if (this.pausedAt === null && this.startTime !== null) this.pausedAt = since;
  }

  get paused() {
    return this.pausedAt !== null;
  }

  /** lasted is the round's time in ms, up to the last letter or space. */
  private lasted() {
    return this.startTime === null || this.lastTime === null ? 0 : this.lastTime - this.startTime;
  }

  private resume(now: number) {
    const away = now - (this.pausedAt ?? now);
    if (this.startTime !== null) this.startTime += away;
    if (this.lastTime !== null) this.lastTime += away;
    this.pausedAt = null;
    this.untimed = true;
  }

  private record(i: number, wrong: boolean, now: number, typed: string) {
    let s = this.samples[i];
    if (!s) {
      const ms = this.lastTime === null || this.untimed ? 0 : Math.round(now - this.lastTime);
      s = { char: this.text[i] ?? "", errors: 0, ms };
      this.samples[i] = s;
    }
    if (wrong && !this.ends.has(i)) {
      s.errors++;
      if (s.typed === undefined) s.typed = typed;
    }
  }

  private setMark(i: number, m: Mark, slip = "") {
    if (this.marks[i] === Mark.Right) this.rightChars--;
    if (m === Mark.Right) this.rightChars++;
    this.marks[i] = m;
    this.slips[i] = slip;
    this.draw.mark(i, m, slip, this.cleanAt(i));
  }

  /** cleanAt: the letter there was typed, and never wrong. */
  cleanAt(i: number): boolean {
    return this.samples[i]?.errors === 0;
  }

  private leaveBackWord() {
    if (this.wordStart(this.pos) === this.backWord) this.backWord = -1;
  }

  private clearWord() {
    if (this.extraLetters.get(this.pos)?.length) {
      this.extraLetters.set(this.pos, []);
      this.draw.extras(this.pos, []);
    }
    const start = this.wordStart(this.pos);
    while (this.pos > start) this.setMark(--this.pos, Mark.Untyped);
  }

  // ---------- what the round sends and shows ----------

  /** typedSamples is the presses to keep, in the order of the text; a space pressed inside a word names the letters it
   * left out, and the last press those of a word the round's end cut off. */
  typedSamples(): Sample[] {
    const out: Sample[] = [];
    let skipped = "";
    this.samples.forEach((s, i) => {
      if (!s) {
        skipped += this.text[i] ?? "";
        return;
      }
      out.push(skipped && s.char === " " ? { ...s, skipped } : s);
      skipped = "";
    });
    const last = out.at(-1);
    const [cut] = skipped.split(" ");
    return last && last.char !== " " && cut ? [...out.slice(0, -1), { ...last, skipped: cut }] : out;
  }

  /** flaws is the round's words that had a mistake, each as it was typed first. */
  flaws(): Flaw[][] {
    const out: Flaw[][] = [];
    const stop = this.backFrom < 0 ? this.text.length : this.backFrom;
    for (let from = 0; from < stop && from < this.pos; ) {
      const end = this.wordEnd(from);
      if (!this.cleanWord(from, end)) {
        const word: Flaw[] = [...this.text.slice(from, end)].map((char, i) => ({
          char,
          bad: (this.samples[from + i]?.errors ?? 1) > 0,
        }));
        const extra = this.samples[end]?.typed;
        if (extra) word.push({ char: extra, bad: true, extra: true });
        out.push(word);
      }
      from = end + 1;
    }
    return out;
  }

  /** soFar is the words of the text so far, for the server to go on from. */
  soFar(): string[] {
    return this.text.trim().split(" ");
  }

  /** paces is how fast each of the round's words was typed so far, the one being typed left out: of one that came back,
   * the last time. */
  paces(): Pace[] {
    const out: Pace[] = [];
    for (let from = 0, n = 0; n < this.wordsTyped; n++) {
      const end = this.wordEnd(from);
      const typed = this.samples.slice(from, end + 1);
      const timed = typed.filter((s) => s && s.ms > 0);
      const ms = timed.reduce((sum, s) => sum + (s?.ms ?? 0), 0);
      const slot = this.slotOf(n);
      out[slot] = {
        ...(slot !== n ? { retried: true } : {}),
        word: this.text.slice(from, end),
        wpm: ms ? timed.length / 5 / (ms / 60000) : 0,
        clean: this.cleanWord(from, end),
      };
      from = end + 1;
    }
    return out;
  }

  /** wpm is the round's speed; null under a second, where two keys pressed at once would be hundreds of words a minute. */
  wpm(): number | null {
    const ms = this.lasted();
    return ms < 1000 ? null : this.rightChars / 5 / (ms / 60000);
  }

  accuracy(): number {
    return this.presses ? (this.rightPresses / this.presses) * 100 : 100;
  }

  /** seconds is every full second of the round's keypresses, a quiet one as 0. */
  seconds(): number[] {
    return Array.from({ length: Math.floor(this.lasted() / 1000) }, (_, i) => this.perSecond[i] ?? 0);
  }
}
