// fit scales an element, whole, to the box of its parent: down until it fits,
// so the screen keeps its proportions at any window size and browser zoom
// instead of running off the page; up a little in a big window, so a wide
// screen at 100 % is not a small island in the middle.

const MAX = 1.47;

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

// The window a dialog is drawn at full size in: as wide as the screen's frame with the page's margins, and a
// laptop's height at 100 %. In a smaller one it shrinks as the frame does.
const FULL = { width: 958, height: 650 };
// The window the header and the footer are drawn at full size in. Their size follows the window in one proportion,
// with no size they hold in between: the browser's zoom makes the window smaller in the page's pixels and the pixels
// bigger by as much, so only a size in proportion to the window stays the same on the screen as the zoom changes.
// The screen between them is fitted to its room the same way, so the three keep their shares at any zoom.
const EDGE = { width: 1320, height: 660 };
// The most they grow: as much as the screen between them (MAX), which stops in about the same window, so in a
// bigger one the whole page stays as it is.
const MAX_EDGE = MAX;

/** edgeZoom is the zoom of the header and the footer (grow) or of a dialog in a window. */
export function edgeZoom(window: Size, grow: boolean): number {
  if (grow) return Math.min(MAX_EDGE, window.width / EDGE.width, window.height / EDGE.height);
  return Math.min(1, window.width / FULL.width, window.height / FULL.height);
}

/** edge scales the header, the footer or a dialog with the window, as fit does the screen between them: zoomed in, or in
 * a small window, the page keeps its proportions, and they do not grow over a screen that shrinks. Below 768 px
 * the page reflows and scrolls instead, and they keep their size. grow: the header and the footer, which follow
 * the window up as well as down; a dialog only shrinks. */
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
