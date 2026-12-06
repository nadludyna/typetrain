// pill is the tint under the chosen option of a row (the modes, a segmented control): one
// element that slides from the option chosen before to the one chosen now, so a choice reads as a move and not as
// two blinks. It takes the chosen option's box; the slide is a transform from where it stood (DESIGN.md, Motion).

import { EASE, ms } from "../core/motion";

const SLIDE_MS = 180;
const CHOSEN = "[aria-pressed='true'], [aria-selected='true'], [aria-current]";

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** pill, on the tint's element, a child of the row; key changes when the choice or the labels do. */
export function pill(node: HTMLElement, _key: unknown) {
  const row = node.parentElement;
  let was: Box | null = null;
  const place = (slide: boolean) => {
    const on = row?.querySelector<HTMLElement>(CHOSEN);
    // a row not on the page (a screen under another) has no sizes: it is placed when it shows
    if (!on?.offsetWidth) {
      node.style.opacity = "0";
      was = null;
      return;
    }
    const to = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight };
    Object.assign(node.style, {
      opacity: "1",
      left: `${to.x}px`,
      top: `${to.y}px`,
      width: `${to.w}px`,
      height: `${to.h}px`,
    });
    if (slide && was && (was.x !== to.x || was.y !== to.y))
      node.animate(
        [
          { transform: `translate(${was.x - to.x}px, ${was.y - to.y}px) scale(${was.w / to.w}, ${was.h / to.h})` },
          { transform: "none" },
        ],
        { duration: ms(SLIDE_MS), easing: EASE },
      );
    was = to;
  };
  place(false);
  // the row's size changes with the window, the language and the font coming in: the tint follows, without a slide
  const watch = new ResizeObserver(() => place(false));
  if (row) watch.observe(row);
  return {
    // once the page has marked the new choice: this runs before the options after the tint are updated, and
    // would find the one chosen before
    update: () => queueMicrotask(() => place(true)),
    destroy: () => watch.disconnect(),
  };
}
