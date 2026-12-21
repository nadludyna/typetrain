// fit scales a drawing, whole, to the box of its parent: the keyboard, to the room the text leaves it. Only a drawing
// is scaled so: the text and the page around it keep their size, so the browser's zoom makes them bigger, and the
// keyboard makes way for them.

export interface Size {
  width: number;
  height: number;
}

/** zoomer decides the zoom from the size the content has at the zoom it set last; null keeps that zoom. The zoom stays
 * between min and max: under min the page scrolls rather than draw the keys too small to read.
 *
 * Content does not always scale in proportion: a label that just fits its line at one zoom takes two at a slightly
 * larger one, as the browser sets letters on whole pixels. So a zoom the content turned out too big at is not tried
 * again in the same room: else the content would grow, wrap, shrink, unwrap and grow again, every frame. */
export function zoomer(max: number, min = 0) {
  const STEP = 0.005; // growing by less is not worth laying the page out again
  let zoom = 1;
  let over = Number.POSITIVE_INFINITY; // the smallest zoom the content was too big at, in this room
  let roomWas = { width: 0, height: 0 };
  return {
    next(size: Size, room: Size): number | null {
      const width = size.width / zoom;
      const height = size.height / zoom;
      if (!width || !height) return null;
      // a new room takes the zoom that fits it, however near the last: else where the keyboard stands would depend on
      // the rooms it passed through on the way, and two screens with the same room would draw it a pixel apart
      const moved = room.width !== roomWas.width || room.height !== roomWas.height;
      if (moved) {
        roomWas = { width: room.width, height: room.height };
        over = Number.POSITIVE_INFINITY;
      }
      const tooBig = size.height > room.height + 0.5 || size.width > room.width + 0.5;
      if (tooBig) over = Math.min(over, zoom);
      const fits = Math.max(min, Math.min(max, room.width / width, room.height / height, over - STEP));
      // rounded down, or the content could be a fraction too big; the 0.05 absorbs the noise of measured sizes, which
      // would draw the same board at 1 on one screen and at 0.999 on the next
      const z = Math.floor(fits * 1000 + 0.05) / 1000;
      if (z === zoom || (tooBig ? z > zoom : !moved && z < zoom + STEP && z > zoom - STEP && z >= min)) return null;
      zoom = z;
      return z;
    },
  };
}

// the keyboard drawn at most this big against its own size (app.css, --kb-most, which keeps its room to that), and at
// least this big
const MAX = 1;
const MIN = 0.3;

/** fit scales node to its room, as zoomer says: its parent's box, or the box room gives (in the screen's pixels) and
 * the elements it is read from, watched for a change. */
export function fit(node: HTMLElement, room?: { box: () => Size; from: Element[] }) {
  const parent = node.parentElement;
  if (!parent) return {};
  let frame = 0;
  const zoomed = zoomer(MAX, MIN);
  const update = () => {
    frame = 0;
    // its size at full scale, from the size it has now: no reset, so no extra layout. Both as the screen draws them,
    // so a zoom of the page round them (app.css, tier) counts in both
    const box = node.getBoundingClientRect();
    // read from the drawing's own size where it has one: its layout, in whole pixels, is the same at every zoom, so a
    // room gets the same zoom whatever zoom the drawing came from, where its drawn box, rounded at each zoom, would
    // tell each a slightly different size
    const drawing = node.firstElementChild;
    const zoom = Number.parseFloat(node.style.zoom) || 1;
    const page =
      parent.currentCSSZoom || (parent.offsetWidth ? parent.getBoundingClientRect().width / parent.offsetWidth : 1);
    const size =
      drawing instanceof HTMLElement && drawing.offsetWidth
        ? { width: drawing.offsetWidth * page * zoom, height: drawing.offsetHeight * page * zoom }
        : box;
    const z = zoomed.next(size, room ? room.box() : parent.getBoundingClientRect());
    if (z !== null) node.style.zoom = z === 1 ? "" : `${z}`;
  };
  const soon = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  // the room changes with the window and with the text over it (fewer lines); the content with the layout
  const watch = new ResizeObserver(soon);
  for (const el of room ? room.from : [parent]) watch.observe(el);
  watch.observe(node);
  update();
  return {
    destroy() {
      watch.disconnect();
      cancelAnimationFrame(frame);
    },
  };
}
