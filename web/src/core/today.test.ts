import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LearnStats, PracticeStats } from "./api-types";
import { app } from "./state.svelte";
import { roundsToday, statsOf } from "./today";

describe("today", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    app.learn = app.practice = null;
  });
  const at = (day: number, hour: number) => vi.setSystemTime(new Date(2026, 2, day, hour, 59));
  /** read is a mode's stats as the server answers the address: with n rounds since the time it names */
  const read = <S>(address: string, n: number) => {
    const since = Number(new URL(address, "http://x").searchParams.get("since"));
    return { history: { rounds: [], count: 99, best: 0, today: n, since } } as unknown as S;
  };

  it("counts the rounds of both modes since the typist's own midnight", () => {
    at(10, 23);
    expect(statsOf("learn")).toBe(`/api/learn/stats?since=${new Date(2026, 2, 10).getTime()}`);
    app.learn = read<LearnStats>(statsOf("learn"), 3);
    expect(roundsToday()).toBe(3); // one mode's stats may not have come yet
    app.practice = read<PracticeStats>(statsOf("practice"), 57);
    expect(roundsToday()).toBe(60);
  });

  it("starts at nothing on a page left open over midnight, and counts a mode again once it was read again", () => {
    at(10, 23);
    app.learn = read<LearnStats>(statsOf("learn"), 3);
    app.practice = read<PracticeStats>(statsOf("practice"), 57);
    at(11, 0);
    expect(roundsToday()).toBe(0);
    app.practice = read<PracticeStats>(statsOf("practice"), 1);
    expect(roundsToday()).toBe(1);
  });
});
