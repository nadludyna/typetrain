// A change of the whole page's look: the browser takes a picture of the page before and after and animates between them
// on the compositor, so nothing is laid out again per frame. A new language cross-fades; a new theme opens as a circle
// from the button that was pressed. Without the browser's support, or with reduced motion, the change is made at once.
// The page changes its look twice a second at most, as a flash of the whole screen can harm a photosensitive user:
// changes that come sooner wait and are made together.

import { flushSync } from "svelte";
import { EASE, reduced } from "../core/motion";
import { VIEW_MS } from "../typing/boardState.svelte";

const KINDS = ["vt-circle", "vt-fade"];
const OVER = "vt-over"; // the pointer is on the board
// the change in motion now: a new one starts and the browser drops this one
let current: ViewTransition | undefined;

type Point = { x: number; y: number };
const HOVERED_MS = 100; // until the browser finds the pointer over the page again

let last = Number.NEGATIVE_INFINITY;
let waiting: (() => void)[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

/** swap makes a change of the page's look, animated from the button that asked for it, if one is given. */
export function swap(change: () => void, from?: HTMLElement) {
  // read now: the button may have left the page when its change has its turn
  const box = from?.getBoundingClientRect();
  const at = box && { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  waiting.push(change);
  clearTimeout(timer);
  timer = setTimeout(
    () => {
      last = performance.now();
      const all = waiting;
      waiting = [];
      animate(() => {
        for (const c of all) c();
      }, at);
    },
    Math.max(0, last + VIEW_MS - performance.now()),
  );
}

// While the browser shows its pictures nothing under them can be clicked: the click lands on the page itself. The
// animation ends at once then, and the click goes to the button it was meant for.
if (typeof window !== "undefined")
  window.addEventListener("click", (e) => {
    if (!current || e.target !== document.documentElement) return;
    current.skipTransition();
    current.finished
      .catch(() => {})
      .then(() => document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("button, a")?.click());
  });

function animate(change: () => void, from?: Point) {
  if (!document.startViewTransition || reduced()) {
    change();
    return;
  }
  const root = document.documentElement;
  root.classList.remove(...KINDS);
  root.classList.add(from ? "vt-circle" : "vt-fade");
  // nothing is hovered under the pictures, and for a frame or two after them: the numbers on the keys would blink
  if (document.querySelector(".board:hover")) root.classList.add(OVER);
  const t = document.startViewTransition(() => flushSync(change));
  current = t;
  t.finished
    .catch(() => {})
    .then(() => {
      if (current !== t) return;
      current = undefined;
      root.classList.remove(...KINDS);
      setTimeout(() => {
        if (!current) root.classList.remove(OVER);
      }, HOVERED_MS);
    });
  if (!from) {
    t.ready.catch(() => {});
    return;
  }
  const { x, y } = from;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  t.ready
    .then(() =>
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 260, easing: EASE, pseudoElement: "::view-transition-new(root)" },
      ),
    )
    .catch(() => {}); // dropped for a newer change: nothing to draw
}
