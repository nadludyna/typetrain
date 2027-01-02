// The days of Progress: the calendar of a year, the line of the speed and the row of what was reached, as places to draw at.

import type { Day } from "./api-types";

/** dateOf is a day as the server writes it, 2027-01-31, by the typist's own clock. */
export const dateOf = (d: Date) =>
  [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => `${n}`.padStart(2, "0")).join("-");
/** noon is the middle of that day, so that no change of the clock moves it to another one. */
export const noon = (date: string) => new Date(`${date}T12:00:00`);

const WEEKS = 53;

/** A place of the calendar: a column of seven days for a week, which begins on Monday. */
export interface Cell {
  date: string;
  week: number;
  /** 0 Monday to 6 Sunday */
  weekday: number;
  /** it begins a month, so the month's name stands over its week */
  month: boolean;
}

/** year is the days of the last 53 weeks, this one included, up to today. */
export function year(today: Date): Cell[] {
  const at = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  const end = dateOf(at);
  at.setDate(at.getDate() - ((at.getDay() + 6) % 7) - 7 * (WEEKS - 1));
  const out: Cell[] = [];
  for (let i = 0; out.at(-1)?.date !== end; i++) {
    out.push({ date: dateOf(at), week: Math.floor(i / 7), weekday: i % 7, month: at.getDate() === 1 });
    at.setDate(at.getDate() + 1);
  }
  return out;
}

const STEPS = [0, 5, 10, 20]; // minutes: a day over each is one shade brighter

/** shade is how bright a day is in the calendar: 0 for nothing typed, to 4. */
export const shade = (minutes: number) => STEPS.filter((from) => minutes > from).length;

/** ticks is two to four round speeds for the lines behind the chart, and the speeds its bottom and top stand for. */
export function ticks(speeds: number[]): { low: number; high: number; at: number[] } {
  const [min, max] = [Math.min(...speeds), Math.max(...speeds)];
  const step = [5, 10, 20, 50, 100].find((s) => (max - min) / s <= 2) ?? 200;
  const low = Math.floor(min / step) * step;
  const high = Math.max(Math.ceil(max / step) * step, low + step);
  return { low, high, at: Array.from({ length: (high - low) / step + 1 }, (_, i) => low + i * step) };
}

/** dates is which of `count` days have their date under the chart: the last one and, at even steps back from it, others,
 * `most` at most. */
export function dates(count: number, most: number): number[] {
  const step = Math.max(1, Math.ceil((count - 1) / Math.max(1, most - 1)));
  return Array.from({ length: count }, (_, i) => i).filter((i) => (count - 1 - i) % step === 0);
}

/** overall is all the days as one: a longer day counts for more in the speed and the accuracy. */
export function overall(days: Day[]): { minutes: number; wpm: number; accuracy: number } {
  const sum = (of: (d: Day) => number) => days.reduce((all, d) => all + of(d), 0);
  const minutes = sum((d) => d.minutes);
  const mean = (of: (d: Day) => number) => (minutes ? sum((d) => of(d) * d.minutes) / minutes : 0);
  return { minutes, wpm: mean((d) => d.wpm), accuracy: mean((d) => d.accuracy) };
}

/** trend is the speeds without what differs from day to day: each the mean of the days around it, as many before as after,
 * so the first and the last stay as they are. */
export function trend(speeds: number[]): number[] {
  const most = Math.min(Math.floor(speeds.length / 10), 5);
  return speeds.map((_, i) => {
    const reach = Math.min(most, i, speeds.length - 1 - i);
    const near = speeds.slice(i - reach, i + reach + 1);
    return near.reduce((sum, n) => sum + n, 0) / near.length;
  });
}

/** curve draws heights that stand `step` apart as one soft line, an SVG path from `left` on. It goes through every one, and
 * between two never higher or lower than both (Fritsch and Carlson). */
export function curve(heights: number[], left: number, step: number): string {
  const rise = heights.slice(1).map((y, i) => y - (heights[i] ?? 0));
  const slope = heights.map((_, i) => {
    const [before, after] = [rise[i - 1] ?? rise[i] ?? 0, rise[i] ?? rise[i - 1] ?? 0];
    return before * after > 0 ? (2 * before * after) / (before + after) : 0;
  });
  return heights.reduce((path, y, i) => {
    const x = left + i * step;
    if (!i) return `M${x} ${y}`;
    const [from, down, up] = [heights[i - 1] ?? 0, slope[i - 1] ?? 0, slope[i] ?? 0];
    return `${path}C${x - (2 * step) / 3} ${from + down / 3} ${x - step / 3} ${y - up / 3} ${x} ${y}`;
  }, "");
}

/** A thing reached: a letter learnt, or a level of Reinforce. */
export interface Mark {
  day: number;
  letter: string;
  level: number;
}

export const marksOf = (days: Day[]): Mark[] =>
  days.flatMap(({ letters, level }, day) => [
    ...letters.map((letter) => ({ day, letter, level: 0 })),
    ...(level ? [{ day, letter: "", level }] : []),
  ]);

/** spread places things in a row, each as near to where it wants to stand as the others let it: in order, `gap` from middle
 * to middle, none outside 0 to width. Of too many the first ones are left out, as null. */
export function spread(wants: number[], gap: number, width: number): (number | null)[] {
  const room = Math.floor(width / gap) + 1;
  const out = wants.slice(Math.max(0, wants.length - room));
  // from the left none nearer than gap to the one before, then back from the right edge
  for (let i = 1; i < out.length; i++) out[i] = Math.max(out[i] ?? 0, (out[i - 1] ?? 0) + gap);
  let most = width;
  for (let i = out.length - 1; i >= 0; i--) {
    out[i] = Math.min(out[i] ?? 0, most);
    most = (out[i] ?? 0) - gap;
  }
  return [...wants.slice(0, wants.length - out.length).map(() => null), ...out];
}
