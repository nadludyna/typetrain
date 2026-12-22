// A round as a line on its result (Result.svelte): a point per word, in the order typed, as high as the word was fast.
// The scale is the round's own, rounded out to tens. It takes in a speed goal above the round or just under it; a goal
// far under the round is left off, as it would press the round's own ups and downs into a strip.

import type { WordSpeed } from "../core/round";

/** How many of the slowest words are marked on the line. */
const SLOWEST = 3;
/** The width of one character of a word's name under the line, in px (14 px mono), and the space between two names. */
const CHAR = 8.4;
const NAME_GAP = 14;
/** A goal under the round stays on its scale within this share of the round's own span under its floor. */
const NEAR = 0.25;
/** The line keeps this far, in px, from the sides of a chart, here and on the stats: a point's mark at an end stays
 * inside it. */
export const SIDE = 8;
/** The size a chart is drawn at, in px, before it is on the page and measured. */
export const UNMEASURED = { width: 590, height: 143 };

interface ChartPoint {
  word: WordSpeed;
  wpm: number;
  x: number;
  y: number;
  slow: boolean; // one of the round's slowest words
  /** the left edge of its name under the line; null when it has none */
  name: number | null;
}

interface Chart {
  points: ChartPoint[];
  line: string; // the path through the points
  ticks: { value: number; y: number }[]; // the scale: top and bottom
  goal: number | null; // the goal's height; null with no goal, or one far under the round
}

/** roundChart draws the words that were timed on a width × height field; null when there are none. */
export function roundChart(words: WordSpeed[], width: number, height: number, goal?: number): Chart | null {
  const timed = words.flatMap((word) => (word.wpm === null ? [] : [{ word, wpm: word.wpm }]));
  if (!timed.length) return null;
  const speeds = timed.map((p) => p.wpm);
  const own = { top: Math.max(...speeds) * 1.1, bottom: Math.min(...speeds) * 0.8 };
  const span = own.top - own.bottom;
  const near = goal !== undefined && goal >= own.bottom - span * NEAR ? goal : undefined;
  const bottom = Math.floor(Math.min(own.bottom, (near ?? Infinity) * 0.8) / 10) * 10;
  const top = Math.max(bottom + 10, Math.ceil(Math.max(own.top, (near ?? 0) * 1.1) / 10) * 10);
  const y = (v: number) => height - ((v - bottom) / (top - bottom)) * height;
  const slowest = new Set(
    [...timed.keys()].sort((a, b) => (timed[a]?.wpm ?? 0) - (timed[b]?.wpm ?? 0)).slice(0, SLOWEST),
  );
  const points: ChartPoint[] = timed.map((p, n) => ({
    ...p,
    x: SIDE + (n / Math.max(1, timed.length - 1)) * (width - 2 * SIDE),
    y: y(p.wpm),
    slow: slowest.has(n),
    name: null,
  }));
  // a name is centred under its point, or moved inward at a side; of two that would meet only the slower word keeps its
  const named: { left: number; right: number }[] = [];
  for (const p of points.filter((q) => q.slow).sort((a, b) => a.wpm - b.wpm)) {
    const room = `${p.word.word} ${p.wpm}`.length * CHAR;
    const left = Math.max(0, Math.min(width - room, p.x - room / 2));
    if (named.some((n) => left < n.right + NAME_GAP && n.left < left + room + NAME_GAP)) continue;
    named.push({ left, right: left + room });
    p.name = left;
  }
  return {
    points,
    line: points.map((p, n) => `${n ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" "),
    ticks: [top, bottom].map((value) => ({ value, y: y(value) })),
    goal: near === undefined ? null : y(near),
  };
}
