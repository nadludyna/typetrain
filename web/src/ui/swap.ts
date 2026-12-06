// A change of the whole page's look, drawn as a motion: the browser takes a
// picture of the page before and after and moves between them on the
// compositor, so nothing is laid out again per frame. A new language
// cross-fades; a new theme opens as a circle from the button that asked for it.
// Without the browser's support, or with reduced motion, the change is
// simply made.

import { flushSync } from "svelte";
import { EASE, reduced } from "../core/motion";

const KINDS = ["vt-circle", "vt-fade"];
// the change in motion now: a second click starts a new one and the browser drops the first
let current: ViewTransition | undefined;

export function swap(change: () => void, from?: HTMLElement) {
  if (!document.startViewTransition || reduced()) {
    change();
    return;
  }
  const root = document.documentElement;
  root.classList.remove(...KINDS);
  root.classList.add(from ? "vt-circle" : "vt-fade");
  const t = document.startViewTransition(() => flushSync(change));
  current = t;
  t.finished
    .catch(() => {})
    .then(() => {
      if (current === t) root.classList.remove(...KINDS);
    });
  if (!from) {
    t.ready.catch(() => {});
    return;
  }
  const b = from.getBoundingClientRect();
  const x = b.left + b.width / 2;
  const y = b.top + b.height / 2;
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
