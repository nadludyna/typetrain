// The change of the theme: the browser takes a picture of the page before and after and fades one into the other on the
// compositor, so nothing is laid out again per frame. Without the browser's support it is made at once.
//
// The screen goes from near black to near white. Again and again within a second, that is a flash, which can harm a
// photosensitive user. So the theme changes twice a second at most, by an even fade (app.css), with reduced motion too,
// as nothing moves in it; clicks that come sooner wait and are made together.

import { flushSync } from "svelte";
import { app } from "../core/state.svelte";
import { VIEW_MS } from "../typing/boardState.svelte";

let wanted = app.theme; // what the clicks so far ask for: the page follows at its own pace
let last = Number.NEGATIVE_INFINITY;
let timer: ReturnType<typeof setTimeout> | undefined;
let fading: Promise<void> | undefined;

/** nextTheme turns the other theme on, when its turn comes. */
export function nextTheme() {
  wanted = wanted === "dark" ? "light" : "dark";
  next();
}

// While the browser shows its pictures nothing under them can be clicked: the click lands on the page itself. It goes to
// the button it was meant for when they are gone.
if (typeof window !== "undefined")
  window.addEventListener("click", (e) => {
    if (e.target !== document.documentElement) return;
    fading?.then(() => document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("button, a")?.click());
  });

function next() {
  clearTimeout(timer);
  if (fading || wanted === app.theme) return;
  timer = setTimeout(
    () => {
      last = performance.now();
      fade(() => app.setTheme(wanted));
    },
    Math.max(0, last + VIEW_MS - performance.now()),
  );
}

function fade(change: () => void) {
  if (!document.startViewTransition) {
    change();
    return;
  }
  const root = document.documentElement;
  root.classList.add("vt-theme");
  const t = document.startViewTransition(() => flushSync(change));
  t.ready.catch(() => {}); // a hidden page has nothing to draw
  fading = t.finished
    .catch(() => {})
    .then(() => {
      root.classList.remove("vt-theme");
      fading = undefined;
      next();
    });
}
