// The typist's speed day by day, for the line under Reinforce's text (Days.svelte).

import type { Round } from "../core/api-types";
import { mean } from "./result";

/** A day with rounds: the mean speed and accuracy of them. */
export interface Day {
  at: Date; // when one of them was finished
  wpm: number;
  accuracy: number;
}

/** so many days are shown at most, the newest */
const MOST = 60;
/** The line's height is at least this share of its top speed, so an even pace looks even. */
const LEAST = 0.25;

/** daysOf is the days of a history, whose newest round is first, from the oldest day to the newest. */
export function daysOf(rounds: Pick<Round, "wpm" | "accuracy" | "finishedAt">[]): Day[] {
  const days = new Map<string, typeof rounds>();
  for (const r of rounds) {
    const day = new Date(r.finishedAt).toDateString();
    days.set(day, [...(days.get(day) ?? []), r]);
  }
  return [...days.values()]
    .slice(0, MOST)
    .reverse()
    .map((of) => ({
      at: new Date(of[0]?.finishedAt ?? 0),
      wpm: mean(of.map((r) => r.wpm)),
      accuracy: mean(of.map((r) => r.accuracy)),
    }));
}

/** heights is how high each day's point stands, from 0 at the slowest to 1 at the fastest. */
export function heights(days: Day[]): number[] {
  const speeds = days.map((d) => d.wpm);
  const [low, high] = [Math.min(...speeds), Math.max(...speeds)];
  const span = Math.max(high - low, high * LEAST);
  const foot = (low + high - span) / 2; // a flat line is in the middle
  return speeds.map((v) => (span ? (v - foot) / span : 0.5));
}
