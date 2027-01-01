// The text of a round as the page shows it: what stands at each position, and how the letters are set in lines
// (core/lines.ts). The round (core/round.ts) writes its marks here, Text.svelte draws them.

import { breakLines, fillLines } from "../core/lines";
import type { Draw, Mark, Round } from "../core/round";

export class Sheet implements Draw {
  chars = $state<string[]>([]);
  marks = $state<Mark[]>([]);
  slips = $state<string[]>([]);
  /** the letters that had no mistake: one put right with Backspace is not among them */
  clean = $state<boolean[]>([]);
  extra = $state<Record<number, string[]>>({});
  /** where the words that came back after a mistake begin, -1 for none */
  back = $state(-1);
  /** the letters that words were chosen for after a stumble */
  chosen = $state.raw<ReadonlySet<number>>(new Set());
  /** the texts shown so far: a new one is a new element, so nothing glides over from the old one */
  texts = $state(0);

  // The text is set in lines of `cols` characters. `room` of them are shown (app.css, --lines): three, fewer in a short
  // window. With three, the line being typed is the middle one from the second line on; with fewer, the first
  cols = $state(0);
  room = $state(3);
  /** the index each line begins at */
  starts = $state.raw<number[]>([]);
  /** the same without the first one: where a line breaks */
  readonly breaks = $derived(new Set(this.starts.slice(1)));
  private whole = $state(false); // the round's last word is here: no line comes after the last one
  /** how many lines the text was moved up when its last word came: it does not go back down for it */
  held = $state(0);

  /** centred: the text is there from the start, so its lines are alike in length, and one with fewer lines than are shown
   * stands in the middle (Learn). Otherwise it grows word by word from the top left, and each line is filled */
  constructor(private centred: boolean) {}

  mark(i: number, mark: Mark, slip: string, clean: boolean) {
    this.marks[i] = mark;
    this.slips[i] = slip;
    this.clean[i] = clean;
  }

  extras(at: number, letters: string[]) {
    this.extra[at] = letters;
  }

  /** add takes in what the round has more than is here. */
  add(round: Round) {
    const from = this.chars.length;
    // the server sends whole portions: what is after the round's last letter is not shown
    const end = round.endAt < 0 ? round.text.length : round.endAt;
    this.chars.push(...round.text.slice(from, end));
    this.marks.push(...round.marks.slice(from, end));
    this.slips.push(...round.slips.slice(from, end));
    for (let i = from; i < end; i++) this.clean.push(round.cleanAt(i));
    this.back = round.backFrom;
    if (round.chosen.size !== this.chosen.size) this.chosen = new Set(round.chosen);
    const held = this.whole ? this.held : this.scrollAt(this.rowOf(round.pos));
    this.break(from);
    this.held = held;
    this.whole = round.endAt >= 0;
  }

  /** again shows a round that was put aside, on the lines it had. */
  again(round: Round, { cols, starts, held }: Pick<Sheet, "cols" | "starts" | "held">) {
    this.clear();
    this.cols = cols;
    this.starts = starts;
    this.add(round);
    this.held = held;
    this.extra = Object.fromEntries(round.extraLetters);
  }

  clear() {
    this.chars = [];
    this.marks = [];
    this.slips = [];
    this.clean = [];
    this.extra = {};
    this.starts = [];
    this.back = -1;
    this.chosen = new Set();
    this.whole = false;
    this.held = 0;
  }

  /** fit sets the text for so many characters in a line and so many lines, and says whether that changed anything. */
  fit(cols: number, room: number): boolean {
    if (cols === this.cols && room === this.room) return false;
    this.room = room;
    if (cols !== this.cols) {
      this.cols = cols;
      this.starts = [];
      this.held = 0;
      if (this.chars.length) this.break(0);
    }
    return true;
  }

  /** break breaks the text into lines from its last line on; the letters before `kept` stay on theirs. The words that
   * came back after a mistake, and every word of a text that grows, go on where the text ends. */
  private break(kept: number) {
    const text = this.chars.join("");
    const own = this.back < 0 ? text : text.slice(0, this.back);
    if (this.centred && kept < own.length) {
      const end = this.whole;
      const balance = end && !kept;
      this.onward((from) => breakLines(own, this.cols, { from, kept, end, balance }));
    }
    if (!this.centred || this.back >= 0) this.onward((from) => fillLines(text, this.cols, from));
  }

  /** onward sets the lines anew from the last one on. */
  private onward(lines: (from: number) => number[]) {
    this.starts = [...this.starts.slice(0, -1), ...lines(this.starts.at(-1) ?? 0)];
  }

  /** rowOf is the line of a position. */
  rowOf(pos: number) {
    return Math.max(
      0,
      this.starts.findLastIndex((s) => s <= pos),
    );
  }

  /** scrollAt is how many lines the text is moved up while this line is typed. */
  scrollAt(row: number) {
    const to = Math.max(0, row - (this.room >= 3 ? 1 : 0));
    if (!this.whole) return to;
    const spare = this.room - this.starts.length;
    if (this.centred && spare > 0) return -spare / 2;
    return Math.min(to, Math.max(this.held, -spare));
  }
}
