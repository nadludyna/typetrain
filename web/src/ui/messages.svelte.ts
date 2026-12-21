// The page's short messages (ui/Toasts.svelte). A message stays at least SHOWN_MS and then until the next key press or
// click, so it is never gone before a slow reader, or one who was away, has seen it.

interface Toast {
  id: number;
  text: string;
}

const SHOWN_MS = 5000;
let next = 0;

export const toasts = $state<Toast[]>([]);

const since = new Map<number, number>();

/** toast shows a message; one already shown stays longer instead of showing twice (a key pressed again and again). */
export function toast(text: string) {
  const shown = toasts.find((t) => t.text === text);
  const id = shown?.id ?? next++;
  if (!shown) toasts.push({ id, text });
  since.set(id, performance.now());
}

/** dropSeen removes the messages that have been shown long enough. */
export function dropSeen() {
  const now = performance.now();
  for (const [id, at] of since) {
    if (now - at < SHOWN_MS) continue;
    since.delete(id);
    toasts.splice(
      toasts.findIndex((t) => t.id === id),
      1,
    );
  }
}
