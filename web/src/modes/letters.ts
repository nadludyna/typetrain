// The words of Learn and Practice: portions the server builds from the letter
// model and the last rounds, a few ahead of the typist.

import { post, roundId, save } from "../core/api";
import type { PortionRequest, Portions, Result } from "../core/api-types";
import type { Round } from "../core/round";
import type { Kind } from "../core/state.svelte";

export const ROUND_WORDS = 30; // RoundWords in internal/engine/round.go, and one of the Lengths in internal/config

// One stream gives every round of a source: each round starts with a new id.
export class LetterStream {
  private id = "";

  constructor(
    private path: "learn" | "practice",
    private kind: Kind,
    private level = 0,
    /** Learn: the letter the typist picked to practise, "" for Learn's own choice */
    private focus = "",
  ) {}

  private async ask(req: Pick<PortionRequest, "start" | "recent" | "retry">): Promise<Portions> {
    const body: PortionRequest = { ...req, kind: this.kind, level: this.level, focus: this.focus };
    return post<Portions>(`/api/${this.path}/portion`, body);
  }

  async start() {
    const first = await this.ask({ start: true, recent: [], retry: [] });
    // only once its words are here: without them the round before goes on, and is saved under its own id
    this.id = roundId();
    return first;
  }

  /** next is the words after portion k; none once the round has its `words`. */
  async next(k: number, r: Round, words: number): Promise<string[][]> {
    if (r.wordsLoaded >= words) return [];
    return (await this.ask({ start: false, recent: r.soFar(), retry: r.mistyped(k) })).words;
  }

  /** result is the round's end as the server takes it. */
  result(r: Round, length: string): Result {
    return {
      id: this.id,
      keys: r.typedSamples(),
      wpm: Math.round((r.wpm() ?? 0) * 10) / 10,
      accuracy: Math.round(r.accuracy() * 10) / 10,
      perSecond: r.seconds(),
      length,
      kind: this.kind,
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
