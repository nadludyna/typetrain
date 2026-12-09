// A round as a line on its result (Result.svelte): a point a word, in the
// order typed, as high as the word was fast. The scale is the round's own,
// rounded out to tens. It takes in a speed goal over the round, the way
// still to go, and one just under it; a goal far under the round is left
// off the scale, as it would press the round's own ups and downs into a
// strip; its value is kept, for a mark at the field's floor that says it is
// there, far behind.

import type { WordSpeed } from "../core/round";

/** How many of the slowest words are marked on the line. */
const SLOWEST = 3;
/** A slow word's name under its point, as wide as this in px at most: two names whose room meets keep the slower. */
const NAME_ROOM = 110;
/** Within this, in px, of a side a name stands inward from its point, not centred on it, so it stays inside the line. */
const NAME_EDGE = 60;
/** A goal under the round stays on its scale within this share of the round's own span under its floor. */
const NEAR = 0.25;
/** The line keeps this far, in px, from the field's sides: a point's mark at an end stays inside the field. */
const SIDE = 8;

interface ChartPoint {
  word: WordSpeed;
  wpm: number;
  x: number;
  y: number;
  slow: boolean; // one of the round's slowest words
  named: boolean; // slow, and with room for its name under the line
  anchor: "start" | "middle" | "end"; // where the name stands against its point: inward at a side
}

interface Chart {
  points: ChartPoint[];
  line: string; // the path through the points
  area: string; // the same, closed along the bottom
  ticks: { value: number; y: number }[]; // the scale: top, middle, bottom
  goal: number | null; // the goal's height on the line's scale; null with no goal, or one far under the round
  under: number | null; // a goal left off the scale for being far under the round: its value, for a mark at the floor
}

/** roundChart draws the words that were timed on a width × height field; null when there are too few for a line. */
export function roundChart(words: WordSpeed[], width: number, height: number, goal?: number): Chart | null {
  const timed = words.flatMap((word) => (word.wpm === null ? [] : [{ word, wpm: word.wpm }]));
  if (timed.length < 2) return null;
  const speeds = timed.map((p) => p.wpm);
  const own = { top: Math.max(...speeds) * 1.1, bottom: Math.min(...speeds) * 0.8 };
  const span = own.top - own.bottom;
  const near = goal !== undefined && goal >= own.bottom - span * NEAR ? goal : undefined;
  const top = Math.ceil(Math.max(own.top, (near ?? 0) * 1.1) / 10) * 10;
  const bottom = Math.floor(Math.min(own.bottom, (near ?? Infinity) * 0.8) / 10) * 10;
  const y = (v: number) => height - ((v - bottom) / (top - bottom)) * height;
  const slowest = new Set(
    [...timed.keys()].sort((a, b) => (timed[a]?.wpm ?? 0) - (timed[b]?.wpm ?? 0)).slice(0, SLOWEST),
  );
  const points: ChartPoint[] = timed.map((p, n) => {
    const x = SIDE + (n / (timed.length - 1)) * (width - 2 * SIDE);
    const anchor = x < NAME_EDGE ? "start" : x > width - NAME_EDGE ? "end" : "middle";
    return { ...p, x, y: y(p.wpm), slow: slowest.has(n), named: false, anchor };
  });
  // the room a name takes, from its anchor: a name at a side reaches twice as far inward as a centred one
  const room = (p: ChartPoint) =>
    p.anchor === "start"
      ? [p.x, p.x + NAME_ROOM]
      : p.anchor === "end"
        ? [p.x - NAME_ROOM, p.x]
        : [p.x - NAME_ROOM / 2, p.x + NAME_ROOM / 2];
  const meet = (a: ChartPoint, b: ChartPoint) => {
    const [a0 = 0, a1 = 0] = room(a);
    const [b0 = 0, b1 = 0] = room(b);
    return a0 < b1 && b0 < a1;
  };
  const named: ChartPoint[] = [];
  for (const p of points.filter((q) => q.slow).sort((a, b) => a.wpm - b.wpm)) {
    if (named.some((q) => meet(q, p))) continue;
    p.named = true;
    named.push(p);
  }
  const line = points.map((p, n) => `${n ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  return {
    points,
    line,
    area: `${line} L${width - SIDE} ${height} L${SIDE} ${height} Z`,
    ticks: [top, Math.round((top + bottom) / 2), bottom].map((value) => ({ value, y: y(value) })),
    goal: near === undefined ? null : y(near),
    under: goal !== undefined && near === undefined ? goal : null,
  };
}
