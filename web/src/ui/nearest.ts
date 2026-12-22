// nearest: a chart's hover. As the pointer moves over the chart it picks the point nearest along x, so a point is
// found without aiming at its mark; leaving the chart picks none.

type Options = {
  /** xs: the points' x, in the px that the chart is drawn in */
  xs: number[];
  /** width: the chart's width in those px; on the screen it is more where the page is drawn bigger */
  width: number;
  pick: (index: number | null) => void;
};

/** nearestIndex is the index of the x closest to at, or null when there are none. */
export function nearestIndex(xs: number[], at: number): number | null {
  if (!xs.length) return null;
  return xs.reduce((near, x, n) => (Math.abs(x - at) < Math.abs((xs[near] ?? 0) - at) ? n : near), 0);
}

export function nearest(node: HTMLElement, options: Options) {
  let o = options;
  const over = (e: PointerEvent) => {
    const box = node.getBoundingClientRect();
    o.pick(nearestIndex(o.xs, ((e.clientX - box.left) / box.width) * o.width));
  };
  const gone = () => o.pick(null);
  node.addEventListener("pointermove", over);
  node.addEventListener("pointerleave", gone);
  return {
    update(next: Options) {
      o = next;
    },
    destroy() {
      node.removeEventListener("pointermove", over);
      node.removeEventListener("pointerleave", gone);
    },
  };
}

/** edge is the tooltip's shift for a point at fraction f of the chart's width: centred over it; near either side of the chart
 * its edge is at the point and it extends inward, so it stays inside the chart. */
export function edge(f: number): string {
  return f < 0.25 ? "" : f > 0.75 ? "-translate-x-full" : "-translate-x-1/2";
}
