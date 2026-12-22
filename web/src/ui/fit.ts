// fit scales the keyboard to the box of its parent, which is smaller in a small or zoomed window. Only the keyboard is
// scaled: the text keeps its size, so the browser's zoom makes it bigger.

export interface Size {
  width: number;
  height: number;
}

/** zoomer decides the zoom from the size the content has at the zoom it set last; null keeps that zoom. The zoom stays
 * between min and max: smaller keys could not be read, so the page scrolls instead.
 *
 * The size does not follow the zoom exactly, as the browser rounds letters to whole pixels: a label can wrap at a
 * slightly larger zoom. So a zoom at which the content was too big is not tried again in the same room. Otherwise the
 * content could grow and shrink on every frame. */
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
      // a new room always gets the zoom that fits it, even one close to the last. Otherwise the zoom would depend on the
      // rooms before it, and the board would differ by a pixel between two windows of the same size
      const moved = room.width !== roomWas.width || room.height !== roomWas.height;
      if (moved) {
        roomWas = { width: room.width, height: room.height };
        over = Number.POSITIVE_INFINITY;
      }
      const tooBig = size.height > room.height + 0.5 || size.width > room.width + 0.5;
      if (tooBig) over = Math.min(over, zoom);
      const fits = Math.max(min, Math.min(max, room.width / width, room.height / height, over - STEP));
      // rounded down, so the content is never a fraction too big; the 0.05 absorbs the noise of measured sizes, which
      // could turn 1 into 0.999
      const z = Math.floor(fits * 1000 + 0.05) / 1000;
      if (z === zoom || (tooBig ? z > zoom : !moved && z < zoom + STEP && z > zoom - STEP && z >= min)) return null;
      zoom = z;
      return z;
    },
  };
}

// the largest and the smallest zoom of the keyboard
const MAX = 1;
const MIN = 0.3;

/** fit scales node to its parent's box, as zoomer says, and gives every zoom it sets to zoomed. */
export function fit(node: HTMLElement, zoomed?: (zoom: number) => void) {
  const parent = node.parentElement;
  if (!parent) return {};
  let frame = 0;
  const zooms = zoomer(MAX, MIN);
  const update = () => {
    frame = 0;
    // both sizes are measured as drawn on the screen, so the zoom of the page in a big window (app.css, tier) is in
    // both
    const box = node.getBoundingClientRect();
    // the layout size of the drawing is the same at every zoom, and its drawn box is rounded at each one, so the layout
    // size is used where there is one: the same room then always gives the same zoom
    const drawing = node.firstElementChild;
    const zoom = Number.parseFloat(node.style.zoom) || 1;
    const page =
      parent.currentCSSZoom || (parent.offsetWidth ? parent.getBoundingClientRect().width / parent.offsetWidth : 1);
    const size =
      drawing instanceof HTMLElement && drawing.offsetWidth
        ? { width: drawing.offsetWidth * page * zoom, height: drawing.offsetHeight * page * zoom }
        : box;
    const z = zooms.next(size, parent.getBoundingClientRect());
    if (z === null) return;
    node.style.zoom = z === 1 ? "" : `${z}`;
    zoomed?.(z);
  };
  const soon = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  const watch = new ResizeObserver(soon);
  watch.observe(parent);
  watch.observe(node);
  zoomed?.(1); // a new node is not scaled yet
  update();
  return {
    destroy() {
      watch.disconnect();
      cancelAnimationFrame(frame);
    },
  };
}
