// The words of Learn and Practice: portions the server builds from the
// letter model, one request per portion typed.

import { post, roundId, save } from "../core/api";
import type { PortionRequest, Portions, Result } from "../core/api-types";
import type { Round } from "../core/round";
import type { Kind } from "../core/state.svelte";
import type { Piece } from "./source";

export const ROUND_WORDS = 30; // RoundPortions × PortionWords in internal/config, and one of its Lengths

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

  private async ask(req: Pick<PortionRequest, "start" | "recent" | "retry">): Promise<Piece[]> {
    const body: PortionRequest = { ...req, kind: this.kind, level: this.level, focus: this.focus };
    return (await post<Portions>(`/api/${this.path}/portion`, body)).portions;
  }

  async start() {
    const pieces = await this.ask({ start: true, recent: [], retry: [] });
    // only once its words are here: without them the round before goes on, and is saved under its own id
    this.id = roundId();
    return pieces;
  }

  /** next is the words after portion k; none once the round has its `words`. */
  async next(k: number, r: Round, words: number): Promise<Piece[]> {
    return r.wordsLoaded >= words ? [] : this.ask({ start: false, recent: r.recent(), retry: r.mistyped(k) });
  }

  /** result is the round's end as the server takes it. */
  result(
    r: Round,
    length: string,
    more: Pick<Result, "difficulty" | "struck"> = { difficulty: "", struck: false },
  ): Result {
    return {
      id: this.id,
      keys: r.typedSamples(),
      wpm: Math.round((r.wpm() ?? 0) * 10) / 10,
      accuracy: Math.round(r.accuracy() * 10) / 10,
      perSecond: r.seconds(),
      length,
      kind: this.kind,
      level: this.level,
      ...more,
    };
  }

  send<T>(result: Result) {
    return save<T>(`/api/${this.path}/results`, result);
  }
}
