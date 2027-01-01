// The words of Learn and Practice: portions the server builds from the letter
// model and the last rounds, a few ahead of the typist.

import { post, roundId, save } from "../core/api";
import type { PortionRequest, Portions, Result } from "../core/api-types";
import type { Round } from "../core/round";

// One stream gives every round of a source; each is saved under an id of its own.
export class LetterStream {
  constructor(
    private path: "learn" | "practice",
    private level = 0,
  ) {}

  private async ask(req: Pick<PortionRequest, "start" | "recent"> & { with?: string }): Promise<Portions> {
    const body: PortionRequest = { with: "", ...req, kind: "", level: this.level };
    return post<Portions>(`/api/${this.path}/portion`, body);
  }

  start() {
    return this.ask({ start: true, recent: [] });
  }

  /** wordWith is a word with these letters in it that is not among `recent`; undefined for none (Practice). */
  async wordWith(letters: string, recent: string[]): Promise<string | undefined> {
    return (await this.ask({ start: false, recent, with: letters })).words[0]?.[0];
  }

  /** next is more words; none once the round has its `words`. */
  async next(r: Round, words: number): Promise<string[][]> {
    if (r.wordsLoaded >= words) return [];
    return (await this.ask({ start: false, recent: r.soFar() })).words;
  }

  /** result is the round's end as the server takes it, of a round of so many `words`: it may have ended with fewer, when
   * the server was away. */
  result(r: Round, words: number): Result {
    return {
      id: roundId(),
      keys: r.typedSamples(),
      wpm: Math.round((r.wpm() ?? 0) * 10) / 10,
      accuracy: Math.round(r.accuracy() * 10) / 10,
      perSecond: r.seconds(),
      length: `words-${words}`,
      kind: "",
      level: this.level,
      // the page has no mistake limits; the server keeps those of older rounds
      difficulty: "",
      struck: false,
    };
  }

  send<T>(result: Result) {
    return save<T>(`/api/${this.path}/results`, result);
  }
}
