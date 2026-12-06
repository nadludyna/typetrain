import { describe, expect, it } from "vitest";
import type { Round } from "../core/api-types";
import { best, delta, measures, missed, previous, short } from "./result";

const round = (wpm: number): Round => ({
  mode: "reinforce",
  length: "words-30",
  wpm,
  accuracy: 100,
  chars: 0,
  finishedAt: "",
});

describe("previous", () => {
  // the server sends a mode's rounds newest first, this round at the head
  const history = [60, 59, 58, 57, 56, 55, 54, 53, 52, 51, 50, 49].map(round);

  it("is the rounds just before this one, oldest first", () => {
    expect(previous(history, 3).map((r) => r.wpm)).toEqual([57, 58, 59]);
  });

  it("leaves this round out when there are few", () => {
    expect(previous(history.slice(0, 2)).map((r) => r.wpm)).toEqual([59]);
    expect(previous(history.slice(0, 1))).toEqual([]);
  });
});

describe("measures", () => {
  const history: Round[] = [
    { ...round(70), accuracy: 99, consistency: 90 },
    { ...round(50), accuracy: 95, consistency: 80 },
    { ...round(40), accuracy: 97, consistency: null },
  ];

  it("keeps the mode's order, gives the mark to the first, and leaves out a missing value", () => {
    const out = measures(
      ["steadiness", "speed", "accuracy"],
      { steadiness: null, speed: 70, accuracy: 99 },
      history,
      30,
    );
    expect(out).toEqual([
      { kind: "speed", value: 70, past: [40, 50], mark: 30 },
      { kind: "accuracy", value: 99, past: [97, 95] },
    ]);
  });

  it("skips rounds that have no value for a measure", () => {
    const [m] = measures(["steadiness"], { steadiness: 90, speed: 70, accuracy: 99 }, history);
    expect(m?.past).toEqual([80]);
  });
});

describe("best", () => {
  it("is the count of rounds before it when the round beats them all, and they are at least three", () => {
    expect(best({ kind: "speed", value: 61, past: [50, 60, 55] })).toBe(3);
    expect(best({ kind: "speed", value: 60.2, past: [50, 60, 55] })).toBeNull(); // the same on the page
    expect(best({ kind: "speed", value: 70, past: [50, 60] })).toBeNull();
  });
});

describe("short", () => {
  it("is what is left to the mark, nothing once it is reached", () => {
    expect(short({ kind: "speed", value: 26.2, past: [], mark: 30 })).toBe(4);
    expect(short({ kind: "speed", value: 30, past: [], mark: 30 })).toBe(0);
    expect(short({ kind: "speed", value: 30, past: [] })).toBe(0);
  });
});

describe("missed", () => {
  it("names the letters mistyped, the most mistyped first, and no more than three", () => {
    const at = (char: string, errors: number) => ({ char, errors, ms: 100 });
    expect(missed([at("a", 0), at("c", 1), at("k", 2), at("c", 0), at("k", 1)])).toEqual(["k", "c"]);
    expect(missed([at("a", 1), at("b", 2), at("c", 3), at("d", 4)])).toEqual(["d", "c", "b"]);
    expect(missed([at("a", 0)])).toEqual([]);
  });
});

describe("delta", () => {
  it("is the round against the one before it, none for the first round", () => {
    expect(delta({ kind: "speed", value: 70, past: [40, 50] })).toBe(20);
    expect(delta({ kind: "speed", value: 70, past: [] })).toBeNull();
  });
});
