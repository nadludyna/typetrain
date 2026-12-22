// One keydown listener for the whole page. A layer (a card, the stats) takes every key while it is open; with several
// open, the one with the highest rank does, and of those the newest. Without a layer the handlers of the page get the
// key, newest first, until one prevents its default. A component's handlers live as long as it is mounted. A key that a
// focused element has handled itself (the arrows on the board's keys) is not routed.

import { untrack } from "svelte";

/** A handler says it took the key by preventing its default. */
type Handler = (e: KeyboardEvent) => void;

/** How high a layer stands: a card under the stats, over both a screen on its way (App.svelte), and a question about
 * erasing over all. */
export const Rank = { card: 0, stats: 1, coming: 2, question: 3 } as const;

const layers: { handler: Handler; rank: number; open: () => boolean }[] = [];
let cards = $state(0);

/** cardUp: a card stands over the page, so none of the page's keys work. */
export const cardUp = () => cards > 0;
const page: Handler[] = [];

/** forControl: the key belongs to the browser's own keyboard navigation. On the typing screen Tab starts a new round, so
 * Shift+Tab is the way from the text to the controls; once a control has visible focus, Tab, Enter and Space work on it
 * as everywhere. A letter gives the focus back to the text (typing/Typing.svelte). */
function forControl(e: KeyboardEvent) {
  if (e.key === "Tab" && e.shiftKey) return true;
  const el = document.activeElement;
  return (
    (e.key === "Tab" || e.key === "Enter" || e.key === " ") &&
    !!el &&
    el !== document.body &&
    el.matches(":focus-visible")
  );
}

/** modeKey is the number pressed with Alt, 0 for any other key: it opens a mode from every screen, so no layer takes it. */
export const modeKey = (e: KeyboardEvent) =>
  e.altKey && !e.ctrlKey && !e.metaKey ? Number(/^Digit([1-9])$/.exec(e.code)?.[1] ?? 0) : 0;

function toPage(e: KeyboardEvent) {
  for (let i = page.length - 1; i >= 0; i--) {
    page[i]?.(e);
    if (e.defaultPrevented) return; // asked after the handler: a key handed over early has it prevented already
  }
}

function route(e: KeyboardEvent) {
  if (!e.defaultPrevented && !forControl(e)) deliver(e);
}

/** deliver gives a key to the layer on top, or to the page. */
export function deliver(e: KeyboardEvent) {
  if (modeKey(e)) return toPage(e);
  let top: (typeof layers)[number] | undefined;
  for (const l of layers) if (l.open() && (!top || l.rank >= top.rank)) top = l;
  if (top) {
    top.handler(e);
    return;
  }
  toPage(e);
}

if (typeof window !== "undefined") window.addEventListener("keydown", route);

/** keys gives the page's keys to a handler while its component is on the page and no layer is open. */
export function keys(handler: Handler) {
  $effect(() => {
    page.push(handler);
    return () => {
      page.splice(page.indexOf(handler), 1);
    };
  });
}

/** layer takes every key while its component is open and on top. A component that stays on the page for a moment after
 * it was closed (App's view follows at its own pace) says with open that the keys are the page's again. */
export function layer(rank: number, handler: Handler, open: () => boolean = () => true) {
  const l = { handler, rank, open };
  $effect(() => {
    layers.push(l);
    // untracked: counting must not make this effect depend on the count it changes
    if (rank === Rank.card) untrack(() => cards++);
    return () => {
      layers.splice(layers.indexOf(l), 1);
      if (rank === Rank.card) cards--;
    };
  });
}
