// Free typing: the typist picks the words and the length of a round, and the server gives everyday text (internal/modes/free).
// Nothing adapts and there is no goal: a round is measured against the best one of the same words and length.

import { app } from "../core/state.svelte";
import { keep } from "../core/stored";
import { T } from "../core/texts.svelte";
import { toast } from "../ui/messages.svelte";
import { LetterStream } from "./letters";
import { whole } from "./look";
import { refreshStats } from "./refresh";
import { type Length, lengthId, type Source } from "./source";

/** LENGTHS is every length a round can have: in words, then in seconds. Each is one of the Lengths in internal/config. */
export const LENGTHS: Length[] = [
  { kind: "words", n: 15 },
  { kind: "words", n: 30 },
  { kind: "words", n: 60 },
  { kind: "time", n: 15 },
  { kind: "time", n: 30 },
  { kind: "time", n: 60 },
];
const USUAL: Length = { kind: "words", n: 30 };
const LEVELS = 10; // the word levels of internal/config

/** freeLength is the length picked. */
export const freeLength = (): Length => LENGTHS.find((l) => lengthId(l) === app.length) ?? USUAL;

/** freeLevel is the word level picked. */
export const freeLevel = (): number => (app.level >= 1 && app.level <= LEVELS ? app.level : 1);

export function setLength(length: Length) {
  app.length = lengthId(length);
  keep("length", app.length);
}

export function setLevel(level: number) {
  app.level = level;
  keep("level", level);
}

export function freeSource(): Source {
  const length = freeLength();
  const level = freeLevel();
  const timed = length.kind === "time";
  const stream = new LetterStream("free", timed ? "sprint" : "", level);
  const best = () =>
    Math.max(
      0,
      ...(app.free?.history.rounds ?? [])
        .filter((r) => r.level === level && r.length === lengthId(length))
        .map((r) => r.wpm),
    );
  return {
    mode: "free",
    holds: "always",
    length: () => length,
    start: () => stream.start(),
    next: (k, r) => stream.next(k, r, timed ? Number.MAX_SAFE_INTEGER : length.n),
    async finish(r) {
      const before = whole(best());
      const sent = stream.result(r, lengthId(length));
      await stream.send(sent);
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshStats().catch(() => toast(T.server));
      return {
        result: { round: sent, best: before > 0 && whole(sent.wpm) > before, changes: [], pairs: [] },
        next: null,
      };
    },
  };
}
