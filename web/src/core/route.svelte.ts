// The page's keys go one way. A layer over the page (a
// card, the stats, the settings) takes every key while it is open, and only
// the top one does: the one of the highest rank, and of those the newest, so
// a card that changes under an open dialog never takes the dialog's keys.
// With no layer open, the page's own handlers get the key, the newest first,
// until one takes it (says so, or prevents the key's default). A component
// asks for keys while it is on the page: they are let go when it leaves. A key
// an element already took for itself (a focused picker's arrows) goes no
// further.

import { untrack } from "svelte";

/** A handler says it took the key by returning true or by preventing its default. */
type Handler = (e: KeyboardEvent) => unknown;

/** How high a layer stands: a card under the stats, the stats under the settings, the first visit over all. */
export const Rank = { card: 0, stats: 1, settings: 2, first: 3 } as const;

const layers: { handler: Handler; rank: number }[] = [];
let cards = $state(0);

/** cardUp: a card stands over the page, so none of the page's keys work (the footer stops naming them). */
export const cardUp = () => cards > 0;
const page: Handler[] = [];

function route(e: KeyboardEvent) {
  if (e.defaultPrevented) return;
  let top: (typeof layers)[number] | undefined;
  for (const l of layers) if (!top || l.rank >= top.rank) top = l;
  if (top) {
    top.handler(e);
    return;
  }
  for (let i = page.length - 1; i >= 0; i--) if (page[i]?.(e) === true || e.defaultPrevented) return;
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

/** layer takes every key while its component is open and on top. */
export function layer(rank: number, handler: Handler = () => {}) {
  const l = { handler, rank };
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
