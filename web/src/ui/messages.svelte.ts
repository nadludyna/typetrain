// The page's short messages (ui/Toasts.svelte). One is shown at a time, the last one said; those before it wait for
// their turn. A message stays at least SHOWN_MS and then until the next key press or click, so it is never gone before a
// slow reader, or one who was away, has seen it. While a round is typed the eyes are on the text: the time counts from
// the last key of the round or before a pause.

import { app } from "../core/state.svelte";
import { T } from "../core/texts";

interface Toast {
  id: number;
  text: string;
  /** something was done, not: something is wrong */
  good: boolean;
}

/** SHOWN_MS is how long a message stays at least. */
export const SHOWN_MS = 5000;
let next = 0;
let since = 0; // when the one shown came up

/** the last one is shown */
export const toasts = $state<Toast[]>([]);

/** What is said of the server is one message, the last state in the place of the one before. */
const ABOUT_SERVER: string[] = [T.server, T.save.failed, T.save.done];

/** toast shows a message; one said again stays longer instead of showing twice (a key pressed again and again). That a
 * round waits says also that the server is away, so it stays. */
export function toast(text: string, good = false) {
  if (text === T.server && toasts.some((t) => t.text === T.save.failed)) return toast(T.save.failed);
  if (ABOUT_SERVER.includes(text)) for (const other of ABOUT_SERVER) if (other !== text) dismiss(other);
  if (toasts.at(-1)?.text !== text) {
    dismiss(text);
    toasts.push({ id: next++, text, good });
  }
  since = performance.now();
}

/** dropSeen removes the message shown once it has been there long enough. */
export function dropSeen() {
  const now = performance.now();
  if (app.focus) since = now;
  else if (toasts.length && now - since >= SHOWN_MS) {
    toasts.pop();
    since = now;
  }
}

/** dismiss removes a message that is no longer true. */
export function dismiss(text: string) {
  const at = toasts.findIndex((t) => t.text === text);
  if (at < 0) return;
  if (at === toasts.length - 1) since = performance.now();
  toasts.splice(at, 1);
}
