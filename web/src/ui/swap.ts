// A change of the whole page's look: the browser takes a picture of the page before and after and fades one into the
// other on the compositor, so nothing is laid out again per frame. Without the browser's support it is made at once.
//
// The screen goes from near black to near white with the theme. Fast, or as a bright shape that opens over the page,
// that is a flash, which can harm a photosensitive user. So a new theme fades in slowly and evenly (app.css), with
// reduced motion too, as nothing moves in it; no click cuts it short, and the next change waits for its end. A new
// language changes no light: its fade is short, and with reduced motion there is none. The page changes its look twice
// a second at most: changes that come sooner wait and are made together.

import { flushSync } from "svelte";
import { reduced } from "../core/motion";
import { VIEW_MS } from "../typing/boardState.svelte";

type Look = "theme" | "lang";
const CLASS = { theme: "vt-theme", lang: "vt-lang" };

let last = Number.NEGATIVE_INFINITY;
let waiting: { look: Look; change: () => void }[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let fading: Promise<void> | undefined;

/** swap makes a change of the page's look when its turn comes. */
export function swap(look: Look, change: () => void) {
  waiting.push({ look, change });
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
  if (fading || !waiting.length) return;
  timer = setTimeout(
    () => {
      last = performance.now();
      const all = waiting;
      waiting = [];
      fade(all.some((w) => w.look === "theme") ? "theme" : "lang", () => {
        for (const w of all) w.change();
      });
    },
    Math.max(0, last + VIEW_MS - performance.now()),
  );
}

function fade(look: Look, change: () => void) {
  if (!document.startViewTransition || (look === "lang" && reduced())) {
    change();
    return;
  }
  const root = document.documentElement;
  root.classList.add(CLASS[look]);
  const t = document.startViewTransition(() => flushSync(change));
  t.ready.catch(() => {}); // a hidden page has nothing to draw
  fading = t.finished
    .catch(() => {})
    .then(() => {
      root.classList.remove(CLASS[look]);
      fading = undefined;
      next();
    });
}
