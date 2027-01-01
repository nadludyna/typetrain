// The guide: a sentence about something at the moment it happens for the first time, in the line under the text
// (Line.svelte). Each is said once; the browser remembers which ones were. It asks for nothing and stops nothing.

import { keep, kept } from "../core/stored";
import { SHOWN_MS } from "../ui/messages.svelte";

export type Hint = "letter" | "memory" | "check" | "back" | "level" | "chosen" | "bars" | "tab";

/** A hint and its words. */
export type Said = [hint: Hint, text: string];

class Guide {
  /** what it says now */
  note = $state.raw("");
  private said = new Set(kept<Hint[]>("guide", []));
  private since = 0;

  /** say says the first of these that was not said yet, if nothing else is being said. */
  say(...hints: Said[]) {
    const first = hints.find(([hint]) => !this.said.has(hint));
    if (!first || this.note) return;
    this.said.add(first[0]);
    keep("guide", [...this.said]);
    this.note = first[1];
    this.since = performance.now();
  }

  /** go takes away what has been read: it has stood for a while, and the typist is typing. */
  go() {
    if (performance.now() - this.since >= SHOWN_MS) this.stop();
  }

  stop() {
    this.note = "";
  }

  /** again is the guide from its start: everything was reset. */
  again() {
    this.stop();
    this.said.clear();
    keep("guide", []);
  }
}

export const guide = new Guide();
