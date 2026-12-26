// The page's short messages (ui/Toasts.svelte). A message stays at least SHOWN_MS and then until the next key press or
// click, so it is never gone before a slow reader, or one who was away, has seen it. While a round is typed the eyes are
// on the text: the time counts from the last key of the round or before a pause.

import { app } from "../core/state.svelte";
import { T } from "../core/texts.svelte";

interface Toast {
  id: number;
  text: string;
}

const SHOWN_MS = 5000;
let next = 0;

export const toasts = $state<Toast[]>([]);

const since = new Map<number, number>();

/** toast shows a message; one already shown stays longer instead of showing twice (a key pressed again and again). What
 * it says of the server is one message, the last state in the place of the one before: two lines about one failure
 * would cover the board. That a round waits says also that the server is away, so it stays. */
export function toast(text: string) {
  const about: string[] = [T.server, T.save.failed, T.save.done];
  if (text === T.server && toasts.some((t) => t.text === T.save.failed)) return toast(T.save.failed);
  if (about.includes(text)) for (const t of toasts.filter((t) => t.text !== text && about.includes(t.text))) drop(t.id);
  const shown = toasts.find((t) => t.text === text);
  const id = shown?.id ?? next++;
  if (!shown) toasts.push({ id, text });
  since.set(id, performance.now());
}

const FADED_MS = 200;
/** unspoken gives, in the component that asks, whether no message has the one free place over the board, where the board's
 * label is too: what the label says comes back when the last one has faded. */
export function unspoken(): () => boolean {
  let free = $state(true);
  $effect(() => {
    if (toasts.length) free = false;
    else {
      const timer = setTimeout(() => (free = true), FADED_MS);
      return () => clearTimeout(timer);
    }
  });
  return () => free && !toasts.length;
}

function drop(id: number) {
  since.delete(id);
  toasts.splice(
    toasts.findIndex((t) => t.id === id),
    1,
  );
}

/** dropSeen removes the messages that have been shown long enough. */
export function dropSeen() {
  const now = performance.now();
  for (const [id, at] of since) {
    if (app.focus) since.set(id, now);
    else if (now - at >= SHOWN_MS) drop(id);
  }
}

/** dismiss removes a message that is no longer true. */
export function dismiss(text: string) {
  const shown = toasts.find((t) => t.text === text);
  if (shown) drop(shown.id);
}
