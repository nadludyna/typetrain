import { describe, expect, it } from "vitest";
import type { Round } from "../core/api-types";
import { latest } from "./result";

const round = (wpm: number): Round => ({
  mode: "practice",
  length: "words-30",
  wpm,
  accuracy: 100,
  chars: 0,
  finishedAt: "",
});

describe("latest", () => {
  it("is the mean of the newest rounds, not of the oldest", () => {
    const history = [...Array(3).fill(80), ...Array(9).fill(20)].map(round);
    expect(latest(history, 3, (r) => r.wpm)).toBe(80);
    expect(latest(history, 6, (r) => r.wpm)).toBe(50);
    expect(latest([], 3, (r) => r.wpm)).toBe(0);
  });
});
