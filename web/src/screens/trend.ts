// The rounds as a line on the stats: a point a round, in the order typed,
// as high as its number. The scale is the rounds' own, rounded out to whole
// steps, and takes in the line to reach (Learn's minimum, Practice's goal).

/** A day is named under the line only this far, in px, from the one named before it and from the field's end. */
const DAY_ROOM = 76;
/** The line keeps this far, in px, from the field's sides, so a point's mark at an end stays inside it. */
const SIDE = 8;

interface TrendRound {
  value: number;
  day: string; // the round's day, as it is named under the line
}

interface TrendPoint extends TrendRound {
  x: number;
  y: number;
  best: boolean; // the highest of the rounds: the latest of them, if several
}

interface Trend {
  points: TrendPoint[];
  line: string; // the path through the points
  mean: string; // the same, each point the mean of it and its neighbours: the way the rounds go
  area: string; // the mean, closed along the bottom
  ticks: { value: number; y: number }[]; // the scale: top, middle, bottom
  mark: number | null; // the height of the line to reach
  days: { x: number; label: string }[]; // where a new day starts, those with room for a name
}

/** trendChart draws the rounds on a width × height field; null when there are too few for a line. step is the
 * scale's unit, most its top where the number has one (100 %), smooth how many rounds the mean is taken over. */
export function trendChart(
  rounds: TrendRound[],
  width: number,
  height: number,
  scale: { step: number; most?: number; mark?: number; smooth?: number },
): Trend | null {
  if (rounds.length < 2) return null;
  const values = rounds.map((r) => r.value);
  const { step, most = Number.POSITIVE_INFINITY, mark, smooth = 1 } = scale;
  const top = Math.min(most, Math.ceil((Math.max(...values, mark ?? 0) + step / 2) / step) * step);
  const lowest = Math.floor((Math.min(...values, mark ?? Number.POSITIVE_INFINITY) - step / 2) / step) * step;
  const bottom = Math.max(0, Math.min(lowest, top - 2 * step));
  const y = (v: number) => height - ((v - bottom) / (top - bottom)) * height;
  const highest = values.lastIndexOf(Math.max(...values));
  const points: TrendPoint[] = rounds.map((r, n) => ({
    ...r,
    x: SIDE + (n / (rounds.length - 1)) * (width - 2 * SIDE),
    y: y(r.value),
    best: n === highest,
  }));
  const days: Trend["days"] = [];
  points.forEach((p, n) => {
    if (n > 0 && points[n - 1]?.day === p.day) return;
    const last = days.at(-1);
    if (p.x <= width - DAY_ROOM && (!last || p.x - last.x >= DAY_ROOM)) days.push({ x: p.x, label: p.day });
  });
  const path = (ys: number[]) =>
    points.map((p, n) => `${n ? "L" : "M"}${p.x.toFixed(1)} ${(ys[n] ?? p.y).toFixed(1)}`).join(" ");
  const side = Math.floor(smooth / 2);
  const means = values.map((_, n) => {
    const near = values.slice(Math.max(0, n - side), n + side + 1);
    return y(near.reduce((s, v) => s + v, 0) / near.length);
  });
  const mean = path(means);
  return {
    points,
    line: path(points.map((p) => p.y)),
    mean,
    area: `${mean} L${width - SIDE} ${height} L${SIDE} ${height} Z`,
    ticks: [top, (top + bottom) / 2, bottom].map((value) => ({ value: Math.round(value), y: y(value) })),
    mark: mark === undefined ? null : y(mark),
    days,
  };
}
