// fit scales an element, whole, to the box of its parent: down until it fits,
// so the screen keeps its proportions at any window size and browser zoom
// instead of running off the page; up a little in a big window, so a wide
// screen at 100 % is not a small island in the middle.

const MAX = 1.35;

export interface Size {
  width: number;
  height: number;
}

/** zoomer decides the zoom from the size the content has at the zoom it set last; null keeps that zoom. narrow:
 * below 768 px the screen takes the full width and reflows instead, so only its height counts there.
 *
 * Content does not always scale in proportion: a label that just fits its line at one zoom takes two at a slightly
 * larger one, as the browser sets letters on whole pixels. So a zoom the content turned out too big at is not tried
 * again in the same room: else the content would grow, wrap, shrink, unwrap and grow again, every frame. */
export function zoomer(max: number) {
  const STEP = 0.005; // growing by less is not worth laying the page out again
  let zoom = 1;
  let over = Number.POSITIVE_INFINITY; // the smallest zoom the content was too big at, in this room
  let roomWas = { width: 0, height: 0 };
  return {
    next(size: Size, room: Size, narrow = false): number | null {
      const width = size.width / zoom;
      const height = size.height / zoom;
      if (!width || !height) return null;
      if (room.width !== roomWas.width || room.height !== roomWas.height) {
        roomWas = { width: room.width, height: room.height };
        over = Number.POSITIVE_INFINITY;
      }
      const tooBig = size.height > room.height + 0.5 || (!narrow && size.width > room.width + 0.5);
      if (tooBig) over = Math.min(over, zoom);
      const fits = Math.min(narrow ? 1 : max, narrow ? 1 : room.width / width, room.height / height, over - STEP);
      // rounded down, as the page sets it: a zoom rounded up could leave the content a fraction too big
      const z = Math.floor(fits * 1000) / 1000;
      if (tooBig ? z >= zoom : z < zoom + STEP) return null;
      zoom = z;
      return z;
    },
  };
}

/** fit; scroll: below 768 px let the page scroll it instead of shrinking it to the window's height (the stats). */
export function fit(node: HTMLElement, scroll = false) {
  const parent = node.parentElement;
  if (!parent) return {};
  let frame = 0;
  let zoomed = zoomer(MAX);
  const wide = window.matchMedia("(min-width: 768px)");
  const update = () => {
    frame = 0;
    if (scroll && !wide.matches) {
      node.style.zoom = "";
      zoomed = zoomer(MAX);
      return;
    }
    // its size at full scale, from the size it has now: no reset, so no extra layout
    const box = node.getBoundingClientRect();
    // the room's width with its scrollbar, which shows only while the content is too big: else the room would change
    // as the content shrinks to it, and zoomer would try again the zoom it found too big
    const room = { width: parent.offsetWidth, height: parent.clientHeight };
    const z = zoomed.next(box, room, !wide.matches);
    if (z !== null) node.style.zoom = z === 1 ? "" : `${z}`;
  };
  const soon = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  // the room changes with the window; the content changes when a card shows or a bar loads
  const watch = new ResizeObserver(soon);
  watch.observe(parent);
  watch.observe(node);
  update();
  return {
    destroy() {
      watch.disconnect();
      cancelAnimationFrame(frame);
    },
  };
}

// The window the header and the footer are drawn at full size in: as wide as the screen's frame with the page's
// margins, and a laptop's height at 100 %. In a smaller one they shrink as the frame does.
const FULL = { width: 958, height: 650 };
// The window from which the header and the footer grow: bigger than a laptop's. The screen between them grows with
// the window (MAX), and at their laptop size they would be two thin strips round it. They grow less than the screen
// does, so the text keeps the most room.
const BIG = { width: 1500, height: 860 };
const MAX_EDGE = 1.25;

/** edgeZoom is the zoom of the header, the footer or a dialog in a window: under 1 in a small one; over 1, for
 * those that grow, in a big one. */
export function edgeZoom(window: Size, grow: boolean): number {
  const small = Math.min(1, window.width / FULL.width, window.height / FULL.height);
  if (small < 1 || !grow) return small;
  return Math.min(MAX_EDGE, Math.max(1, Math.min(window.width / BIG.width, window.height / BIG.height)));
}

/** edge scales the header, the footer or a dialog down with the window, as fit does the screen between them: zoomed in, or in
 * a small window, the page keeps its proportions, and they do not grow over a screen that shrinks. Below 768 px
 * the page reflows and scrolls instead, and they keep their size. grow: in a big window it grows too (the header
 * and the footer; a dialog keeps its size). */
export function edge(node: HTMLElement, grow = false) {
  const wide = window.matchMedia("(min-width: 768px)");
  const update = () => {
    const z = wide.matches ? edgeZoom({ width: innerWidth, height: innerHeight }, grow) : 1;
    node.style.zoom = z === 1 ? "" : `${Math.floor(z * 1000) / 1000}`;
  };
  addEventListener("resize", update);
  update();
  return {
    destroy() {
      removeEventListener("resize", update);
    },
  };
}
