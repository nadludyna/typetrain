// The words of Learn and Practice: portions the server builds from the letter
// model and the last rounds, a few ahead of the typist.

import { post, roundId, save } from "../core/api";
import type { PortionRequest, Portions, Result } from "../core/api-types";
import type { Round } from "../core/round";
import { app, type Mode } from "../core/state.svelte";

interface Ahead {
  level: number;
  words: Promise<Portions | null>;
}
const ahead = new Map<Mode, Ahead>();

/** prepare asks for the first words of a mode's next round before they are needed, so that the mode opens, and the round
 * begins, with its text there. They are good until the next round of any mode is saved (modes/refresh.ts). */
export function prepare(mode: Mode) {
  const level = mode === "practice" ? (app.practice?.standing.level ?? 1) : 0;
  ahead.set(mode, { level, words: new LetterStream(mode, level).fresh().catch(() => null) });
}

/** forget drops the words prepared: what they were chosen by has changed. */
export const forget = () => ahead.clear();

// One stream gives every round of a source; each is saved under an id of its own.
export class LetterStream {
  constructor(
    private path: Mode,
    private level = 0,
  ) {}

  private async ask(req: Pick<PortionRequest, "start" | "recent">): Promise<Portions> {
    const body: PortionRequest = { ...req, kind: "", level: this.level };
    return post<Portions>(`/api/${this.path}/portion`, body);
  }

  /** start is the first words of a round: those prepared, if there are any for this level. */
  async start(): Promise<Portions> {
    const had = ahead.get(this.path);
    ahead.delete(this.path);
    return (had?.level === this.level && (await had.words)) || this.fresh();
  }

  fresh() {
    return this.ask({ start: true, recent: [] });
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
