// fit scales the keyboard to the box of its parent, which is smaller in a small or zoomed window. Only the keyboard is
// scaled: the text keeps its size, so the browser's zoom makes it bigger.

import type { Attachment } from "svelte/attachments";

interface Size {
  width: number;
  height: number;
}

// the largest and the smallest zoom of the keyboard: smaller keys could not be read, so the page scrolls instead
const MAX = 1;
const MIN = 0.275;

/** zoomFor is the zoom at which a drawing of this size fits the room, in steps of 1/steps. It is rounded down, so the
 * drawing is never a fraction too big; the 0.02 absorbs the noise of measured sizes, which could turn 1 into 0.999. */
export function zoomFor(drawing: Size, room: Size, steps: number): number {
  const fits = Math.max(MIN, Math.min(MAX, room.width / drawing.width, room.height / drawing.height));
  return Math.floor(fits * steps + 0.02) / steps;
}

/** fit scales node, which holds the keyboard, to its parent's box, and gives every zoom it sets to zoomed. From a key to
 * the next one it is always a whole number of the screen's pixels, so all the keys and gaps of a row are drawn alike. */
export function fit({ pitch, zoomed }: { pitch: number; zoomed?: (zoom: number) => void }): Attachment<HTMLElement> {
  return (node) => {
    const parent = node.parentElement;
    const drawing = node.firstElementChild;
    if (!parent || !(drawing instanceof HTMLElement)) return;
    let frame = 0;
    let zoom = 1;
    const update = () => {
      frame = 0;
      if (!drawing.offsetWidth) return; // not on the screen
      // both by their layout size: a board that is turning over is drawn lower than it is (typing/Board.svelte), and in a
      // big window the page has a zoom of its own (app.css, tier)
      const room = getComputedStyle(parent);
      const page =
        parent.currentCSSZoom || (parent.offsetWidth ? parent.getBoundingClientRect().width / parent.offsetWidth : 1);
      const fits = zoomFor(
        { width: drawing.offsetWidth, height: drawing.offsetHeight },
        { width: Number.parseFloat(room.width), height: Number.parseFloat(room.height) },
        pitch * page * devicePixelRatio,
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
    return () => {
      watch.disconnect();
      cancelAnimationFrame(frame);
    };
  };
}
