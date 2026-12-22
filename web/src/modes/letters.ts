// The words of Learn and Practice: portions the server builds from the
// letter model, one request per portion typed, each with the round's id so
// a request sent twice gets the same answer.

import { post, roundId, save } from "../core/api";
import type { PortionRequest, Portions, Result } from "../core/api-types";
import type { Round } from "../core/round";
import type { Kind } from "../core/state.svelte";
import type { Piece } from "./source";

export const ROUND_WORDS = 30;

// One stream gives every round of a source: each round starts with a new id.
export class LetterStream {
  private id = "";
  private received = 0;

  constructor(
    private path: "learn" | "practice",
    private kind: Kind,
    private level = 0,
    /** Learn: the letter the typist picked to practise, "" for Learn's own choice */
    private focus = "",
  ) {}

  private async ask(req: Partial<PortionRequest>): Promise<Piece[]> {
    const body: PortionRequest = {
      round: this.id,
      index: 0,
      ack: this.received,
      start: false,
      last: false,
      recent: [],
      retry: [],
      kind: this.kind,
      level: this.level,
      focus: this.focus,
      ...req,
    };
    return (await post<Portions>(`/api/${this.path}/portion`, body)).portions;
  }

  async start() {
    const round = roundId();
    const pieces = await this.ask({ round, ack: 0, start: true });
    // only once its words are here: without them the round before goes on, and is saved under its own id
    this.id = round;
    this.received = pieces.length;
    return pieces;
  }

  async next(k: number, r: Round, words: number) {
    const last = r.wordsLoaded >= words;
    const round = this.id;
    const pieces = await this.ask({ index: k + 1, recent: r.recent(), retry: r.mistyped(k), last });
    if (round === this.id) this.received += pieces.length;
    return pieces;
  }

  /** result is the round's end as the server takes it. */
  result(
    r: Round,
    length: string,
    more: Pick<Result, "difficulty" | "struck"> = { difficulty: "", struck: false },
  ): Result {
    const keys = r.typedSamples();
    return {
      id: this.id,
      keys,
      chars: keys.length,
      wpm: Math.round((r.wpm() ?? 0) * 10) / 10,
      accuracy: Math.round(r.accuracy() * 10) / 10,
      perSecond: r.seconds(),
      length,
      kind: this.kind,
      level: this.level,
      ...more,
    };
  }

  send<T>(r: Round, length: string, more?: Pick<Result, "difficulty" | "struck">) {
    return save<T>(`/api/${this.path}/results`, this.result(r, length, more));
  }
}
