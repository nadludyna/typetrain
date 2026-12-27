// The lines of the stats: the rounds, a point each in the order typed, and the last round's words. The scale of the
// rounds is rounded out to whole steps around them and the line to reach (the accuracy or the speed that is the goal), so
// both are always on it. Its lowest number stands on the axis of the rounds.

import type { LastRound, Word } from "../core/api-types";
import { LATELY, mean } from "../modes/result";
import { lengthOf } from "../modes/source";

/** The line of the words begins and ends this far, in px, from the sides, half its own width: right under what is above it. */
const EDGE = 1.5;
/** The line of the rounds keeps this far from both sides: the marks of its ends stay clear of the axis and inside, a
 * record's ring too. */
const SIDE = 10;
/** The numbers of the scale are at least this far apart, and the ticks of the rounds. */
const LINE = 24;
const TICK = 6;
/** how many steps, or rounds, there may be from one number, or tick, to the next: round numbers all */
const EVERY = [1, 2, 5, 10, 20, 50, 100, 200, 500];

interface Point {
  x: number;
  y: number;
}

interface Trend {
  points: (Point & { value: number })[];
  line: string; // the path of the mean
  rounds: string; // the path through every round
  ticks: { value: number; y: number }[]; // the scale, from its top to its bottom, which is on the axis of the rounds
  stops: number[]; // the ticks of that axis: every round's x, or every second, fifth... where they are too many
  mark: number | null; // the height of the line to reach
  best: number; // the index of the highest round, the latest of equals; -1 with no rounds
  /** the mean of the last LATELY rounds, and how far it is from that of as many before them, a whole number; null while
   * there are fewer */
  average: { now: number; change: number | null } | null;
}

const path = (points: Point[]) => points.map((p, n) => `${n ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
/** along is the x of the nth of `count` points spread from `from` to `to`. */
const along = (n: number, count: number, from: number, to: number) => from + (n / Math.max(1, count - 1)) * (to - from);

/** trendChart draws the rounds on a width × height field, in px, `head` px of it left free over the line. step is the
 * scale's unit, most its top where the number has one (100 %). With no rounds there is only the scale and the line to
 * reach. */
export function trendChart(
  values: number[],
  width: number,
  height: number,
  scale: { step: number; most?: number; mark?: number; head?: number },
): Trend {
  const { step, most = Number.POSITIVE_INFINITY, mark, head = 0 } = scale;
  const seen = mark === undefined ? values : [...values, mark];
  const [high, low] = seen.length ? [Math.max(...seen), Math.min(...seen)] : [0, 0];
  const scaleBy = (by: number) => {
    const top = Math.min(most, Math.ceil((high + step / 2) / by) * by);
    const bottom = Math.max(0, Math.floor(Math.min(low - step / 2, top - 2 * step) / by) * by);
    return { by, top, bottom, lines: Math.round((top - bottom) / by) };
  };
  const scales = EVERY.map((n) => scaleBy(n * step));
  const room = Math.max(2, Math.floor((height - head) / LINE));
  const { by, top, bottom, lines } = scales.find((s) => s.lines <= room) ?? scaleBy(step);
  const y = (v: number) => height - ((v - bottom) / (top - bottom)) * (height - head);
  const drawn = (vs: number[]) =>
    vs.map((value, n) => ({ x: along(n, vs.length, SIDE, width - SIDE), y: y(value), value }));
  const means = values.map((_, n) => mean(values.slice(Math.max(0, n + 1 - LATELY), n + 1)));
  const now = means.at(-1);
  const before = values.length < 2 * LATELY ? undefined : means.at(-1 - LATELY);
  const points = drawn(values);
  const apart = (width - 2 * SIDE) / Math.max(1, values.length - 1);
  const nth = EVERY.find((n) => n * apart >= TICK) ?? values.length;
  return {
    points,
    line: path(drawn(means)),
    rounds: path(points),
    ticks: Array.from({ length: lines + 1 }, (_, n) => top - n * by).map((value) => ({ value, y: y(value) })),
    stops: points.filter((_, n) => (values.length - 1 - n) % nth === 0).map((p) => p.x), // the last round has its own
    mark: mark === undefined ? null : y(mark),
    best: values.lastIndexOf(Math.max(...values)),
    average: now === undefined ? null : { now, change: before === undefined ? null : Math.round(now - before) },
  };
}

/** typedShare is how much of its length a round was typed for: under 1 where its mistake limit ended it. */
export function typedShare({ struck, length, words }: Pick<LastRound, "struck" | "length" | "words">): number {
  if (!struck) return 1;
  const { kind, n } = lengthOf(length);
  const seconds = () => words.reduce((sum, w) => sum + (w.wpm ? ((w.word.length + 1) * 12) / w.wpm : 0), 0);
  return Math.min(1, (kind === "words" ? words.length : seconds()) / n);
}

/** wordLine draws the last round's words that were timed, each as high as it was fast; null while they are too few for a
 * line. With a share under 1 the line goes as far as the round did, and `left` is the rest of the way. */
export function wordLine(
  words: Word[],
  width: number,
  height: number,
  share = 1,
): { points: (Point & { word: Word })[]; line: string; left: string } | null {
  const timed = words.filter((w) => w.wpm > 0);
  if (timed.length < (share < 1 ? 1 : 2)) return null;
  const speeds = timed.map((w) => w.wpm);
  const [high, low] = [Math.max(...speeds), Math.min(...speeds)];
  const y = (v: number) => (high === low ? height / 2 : ((high - v) / (high - low)) * height);
  const end = EDGE + share * (width - 2 * EDGE);
  const x = (n: number) => (timed.length > 1 ? along(n, timed.length, EDGE, end) : end);
  const points = timed.map((word, n) => ({ x: x(n), y: y(word.wpm), word }));
  const [from] = points.slice(-1);
  return {
    points,
    line: path(points),
    left: share < 1 && from ? path([from, { x: width - EDGE, y: from.y }]) : "",
  };
}

/** spaced keeps the labels that have `room` px to themselves: first those that matter most, then the others. */
export function spaced<L extends { x: number }>(labels: L[], room: number, first: (l: L) => boolean): L[] {
  const kept: L[] = [];
  for (const l of [...labels.filter(first), ...labels.filter((l) => !first(l))])
    if (kept.every((k) => Math.abs(k.x - l.x) >= room)) kept.push(l);
  return kept;
}
