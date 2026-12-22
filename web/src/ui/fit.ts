// fit scales the keyboard to the box of its parent, which is smaller in a small or zoomed window. Only the keyboard is
// scaled: the text keeps its size, so the browser's zoom makes it bigger.

interface Size {
  width: number;
  height: number;
}

// the largest and the smallest zoom of the keyboard: smaller keys could not be read, so the page scrolls instead
const MAX = 1;
const MIN = 0.3;

/** zoomFor is the zoom at which a drawing of this size fits the room. It is rounded down, so the drawing is never a
 * fraction too big; the 0.05 absorbs the noise of measured sizes, which could turn 1 into 0.999. */
export function zoomFor(drawing: Size, room: Size): number {
  const fits = Math.max(MIN, Math.min(MAX, room.width / drawing.width, room.height / drawing.height));
  return Math.floor(fits * 1000 + 0.05) / 1000;
}

/** fit scales node, which holds the keyboard, to its parent's box, and gives every zoom it sets to zoomed. */
export function fit(node: HTMLElement, zoomed?: (zoom: number) => void) {
  const parent = node.parentElement;
  const drawing = node.firstElementChild;
  if (!parent || !(drawing instanceof HTMLElement)) return {};
  let frame = 0;
  let zoom = 1;
  const update = () => {
    frame = 0;
    if (!drawing.offsetWidth) return; // not on the screen
    // the room is measured as drawn on the screen, the drawing by its layout size, which is the same at every zoom. So
    // the zoom of the page in a big window (app.css, tier) is taken out of the room
    const room = parent.getBoundingClientRect();
    const page = parent.currentCSSZoom || (parent.offsetWidth ? room.width / parent.offsetWidth : 1);
    const fits = zoomFor(
      { width: drawing.offsetWidth, height: drawing.offsetHeight },
      { width: room.width / page, height: room.height / page },
    );
    if (fits === zoom) return;
    zoom = fits;
    node.style.zoom = zoom === 1 ? "" : `${zoom}`;
    zoomed?.(zoom);
  };
  const soon = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  const watch = new ResizeObserver(soon);
  watch.observe(parent);
  zoomed?.(1); // a new node is not scaled yet
  update();
  return {
    destroy() {
      watch.disconnect();
      cancelAnimationFrame(frame);
    },
  };
}
