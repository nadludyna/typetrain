// The rounds as a line on the stats: a point per round, in the order typed. The scale is rounded out to whole steps
// around the rounds and the line to reach (Learn's minimum, Practice's goal), so both are always on it.

/** The line keeps this far, in px, from the sides of the chart, so the mark of a point at an end stays inside it. */
const SIDE = 8;
/** With this many rounds or more the line is a mean over neighbours, and the rounds themselves are a faint line. */
const MANY = 10;
/** The mean is taken over this many rounds, or over this share of them all if that is more: with hundreds of rounds
 * a mean of five would still be all noise. */
const SMOOTH = 5;
const SMOOTH_SHARE = 1 / 20;

interface TrendPoint {
  x: number;
  y: number;
  value: number;
}

interface Trend {
  points: TrendPoint[];
  line: string; // the path of the mean, or of the rounds themselves while there are few
  rounds: string; // the path through every round, "" while `line` is that path
  ticks: { value: number; y: number }[]; // the scale: top and bottom
  mark: number | null; // the height of the line to reach
  best: number; // the index of the highest round, the latest of equals; -1 with no rounds
}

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
  const top = Math.min(most, Math.ceil((high + step / 2) / step) * step);
  const bottom = Math.max(0, Math.min(Math.floor((low - step / 2) / step) * step, top - 2 * step));
  const x = (n: number) => SIDE + (n / Math.max(1, values.length - 1)) * (width - 2 * SIDE);
  const y = (v: number) => height - ((v - bottom) / (top - bottom)) * (height - head);
  const path = (vs: number[]) => vs.map((v, n) => `${n ? "L" : "M"}${x(n).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const many = values.length >= MANY;
  const side = Math.floor(Math.max(SMOOTH, values.length * SMOOTH_SHARE) / 2);
  const means = values.map((_, n) => {
    const near = values.slice(Math.max(0, n - side), n + side + 1);
    return near.reduce((s, v) => s + v, 0) / near.length;
  });
  return {
    points: values.map((value, n) => ({ x: x(n), y: y(value), value })),
    line: path(many ? means : values),
    rounds: many ? path(values) : "",
    ticks: [top, bottom].map((value) => ({ value, y: y(value) })),
    mark: mark === undefined ? null : y(mark),
    best: values.lastIndexOf(Math.max(...values)),
  };
}

/** spaced keeps the labels that have `room` px to themselves: first those that matter most, then the others. */
export function spaced<L extends { x: number }>(labels: L[], room: number, first: (l: L) => boolean): L[] {
  const kept: L[] = [];
  for (const l of [...labels.filter(first), ...labels.filter((l) => !first(l))])
    if (kept.every((k) => Math.abs(k.x - l.x) >= room)) kept.push(l);
  return kept;
}
