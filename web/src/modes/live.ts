// The words of a round of Reinforce, which come one by one while it is typed. The server has sent the whole round at its
// start, chosen by the rounds before. A stumble puts a word with the same letters in, in place of one of those: so the
// round has as many words, and goes on without the server.

import type { Round } from "../core/round";
import type { LetterStream } from "./letters";
import type { More } from "./source";
import { stumbleOf } from "./stumble";

/** How many words a round opens with: two lines of the text. */
export const FIRST = 12;
/** How many words stand ahead of the typist, the one being typed among them: enough to read on, and few enough that the
 * last one is in sight and the word for a stumble is typed soon after it. */
export const AHEAD = 8;

const WAIT_MS = 1000; // a word for a stumble that takes longer is not waited for

export class Live {
  constructor(
    private stream: LetterStream,
    private planned: string[],
    private words: number, // how many the round has
  ) {}

  /** first is the words the round opens with. */
  first(): string[][] {
    return this.take(FIRST);
  }

  /** next is the words that are due once another one is typed. The one for a stumble comes at once, however many there
   * are, and the planned ones then wait. */
  async next(r: Round): Promise<More> {
    const room = this.words - r.wordsLoaded;
    if (room <= 0) return { words: [] };
    const stumble = stumbleOf(r);
    const coming = stumble && [...r.chosen].some((i) => i >= r.pos && r.text.startsWith(stumble.letters, i));
    const served = stumble && !coming ? await this.served(stumble.letters, r) : undefined;
    const word = served ?? (stumble && !coming ? this.sooner(stumble.letters) : undefined);
    const due = Math.min(AHEAD - (r.wordsLoaded - r.wordsTyped), room); // the typist may have gone on meanwhile
    if (!stumble || !word) return { words: this.take(due) };
    return { words: [...this.take(due - 1), [word]], stumble, served: !!served };
  }

  private take(n: number) {
    return this.planned.splice(0, Math.max(0, n)).map((word) => [word]);
  }

  /** served is the server's word with these letters, one that the round does not have; undefined if it has none or is
   * away. */
  private async served(letters: string, r: Round): Promise<string | undefined> {
    const late = new Promise<undefined>((done) => setTimeout(done, WAIT_MS));
    const word = this.stream.wordWith(letters, [...r.soFar(), ...this.planned]).catch(() => undefined);
    return Promise.race([word, late]);
  }

  /** sooner is a planned word with these letters, which comes sooner than planned; undefined for none. */
  private sooner(letters: string): string | undefined {
    const at = this.planned.findIndex((w) => w.length > letters.length && w.includes(letters));
    return at < 0 ? undefined : this.planned.splice(at, 1)[0];
  }
}
