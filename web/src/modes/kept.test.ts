import { describe, expect, it } from "vitest";
import { Round } from "../core/round";
import { type Kept, sourceOf, stash, unstash } from "./kept";
import type { Source } from "./source";

const source = (mode: "learn" | "reinforce"): Source => ({
  mode,
  oneAtATime: true,
  maxMistakes: 0,
  length: () => ({ kind: "words", n: 30 }),
  start: async () => [],
  next: async () => [],
  finish: async () => ({ show: "letter", letter: "a", finish: false }),
});
const kept = (s: Source): Kept => ({
  source: s,
  round: new Round({ mark: () => {}, extras: () => {} }),
  chars: [],
  marks: [],
  extras: {},
  wordOf: [],
  wordAt: [],
  pos: 0,
  typed: 0,
  endAt: -1,
  live: { wpm: 0, acc: 100 },
  left: 0,
  letters: {},
});

describe("kept rounds", () => {
  it("give back the same source for the same choices, and a new one for others", () => {
    const a = sourceOf("reinforce", "x", () => source("reinforce"));
    expect(sourceOf("reinforce", "x", () => source("reinforce"))).toBe(a);
    expect(sourceOf("reinforce", "y", () => source("reinforce"))).not.toBe(a);
  });

  it("give a kept round back once, and only to its own source", () => {
    const s = sourceOf("learn", "1", () => source("learn"));
    const k = kept(s);
    stash(k);
    expect(unstash(source("learn"))).toBeUndefined(); // another source: the round is let go
    stash(k);
    expect(unstash(s)).toBe(k);
    expect(unstash(s)).toBeUndefined();
  });

  it("let a kept round go when the mode's choices change", () => {
    const s = sourceOf("reinforce", "a", () => source("reinforce"));
    stash(kept(s));
    const t = sourceOf("reinforce", "b", () => source("reinforce"));
    expect(unstash(t)).toBeUndefined();
  });
});
