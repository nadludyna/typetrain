import { describe, expect, it } from "vitest";
import type { Round } from "../core/api-types";
import { best, type Change, daysOf, latest, measures, previous, type RoundResult, reachedGoal, short } from "./result";

const round = (wpm: number): Round => ({
  mode: "practice",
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

describe("latest", () => {
  it("is the mean of the newest rounds, not of the oldest", () => {
    const history = [...Array(3).fill(80), ...Array(9).fill(20)].map(round);
    expect(latest(history, 3, (r) => r.wpm)).toBe(80);
    expect(latest(history, 6, (r) => r.wpm)).toBe(50);
    expect(latest([], 3, (r) => r.wpm)).toBe(0);
  });
});

describe("daysOf", () => {
  const now = Date.parse("2026-01-31T12:00:00Z");
  const days = (n: number) => ({ ...round(30), finishedAt: new Date(now - n * 86_400_000).toISOString() });

  it("counts the days from the first round to now", () => {
    expect(daysOf({ rounds: [days(0), days(5.5)], count: 2 }, now)).toBe(6);
    expect(daysOf({ rounds: [days(0)], count: 1 }, now)).toBe(1);
  });

  it("is not known when the server left the first rounds out", () => {
    expect(daysOf({ rounds: [days(0), days(49)], count: 80 }, now)).toBeNull();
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

describe("reachedGoal", () => {
  const landed = (value: number, changes: Change[] = [], kind: "speed" | "accuracy" = "speed") =>
    ({ measures: [{ kind, value, past: [], mark: 30 }], changes }) as unknown as RoundResult;

  it("is a round at its speed goal or faster", () => {
    expect(reachedGoal(landed(30))).toBe(true);
    expect(reachedGoal(landed(29.4))).toBe(false);
    expect(reachedGoal(landed(99, [], "accuracy"))).toBe(false);
  });

  it("is not a round that the mistake limit ended, however fast", () => {
    expect(reachedGoal(landed(115, [{ kind: "passed" }]))).toBe(true);
    expect(reachedGoal(landed(115, [{ kind: "struck" }]))).toBe(false);
  });
});

describe("short", () => {
  it("is what is left to the mark, nothing once it is reached", () => {
    expect(short({ kind: "speed", value: 26.2, past: [], mark: 30 })).toBe(4);
    expect(short({ kind: "speed", value: 30, past: [], mark: 30 })).toBe(0);
    expect(short({ kind: "speed", value: 30, past: [] })).toBe(0);
  });
});
