// How often what is on the screen may change, however fast the typist is: a large area or a light that flashes quickly can
// cause a seizure.

import { untrack } from "svelte";

/** VIEW_MS is the shortest time a screen, the board or the page's look stays before it changes again. */
export const VIEW_MS = 500;

/** settled follows a value, but changes at most once per `ms`: the first change applies at once, a change that comes
 * too soon waits, and only the last one counts. It keeps large areas from flickering when a shortcut is hammered.
 * undefined changes nothing: the last value stays. */
export function settled<T>(want: () => T, ms: number): () => T {
  let value = $state.raw(untrack(want));
  let since = Number.NEGATIVE_INFINITY;
  $effect.pre(() => {
    const to = want();
    if (to === undefined || to === untrack(() => value)) return;
    const apply = () => {
      value = to;
      since = performance.now();
    };
    const wait = since + ms - performance.now();
    if (wait <= 0) {
      apply();
      return;
    }
    const timer = setTimeout(apply, wait);
    return () => clearTimeout(timer);
  });
  return () => value;
}

const LIT_MS = 500;

/** paced limits a light: the same thing is lit twice a second at most, and nothing is lit while it waits for its time. */
export function paced(want: () => string): () => string {
  const at = new Map<string, number>(); // when each thing was last lit
  let lit = $state("");
  $effect.pre(() => {
    const key = want();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const turn = () => {
      const was = untrack(() => lit);
      if (key === was) return;
      const now = performance.now();
      const due = key ? (at.get(key) ?? Number.NEGATIVE_INFINITY) + LIT_MS : now;
      const to = now >= due ? key : "";
      lit = to;
      if (to) at.set(to, now);
      if (to !== key) timer = setTimeout(turn, due - now);
    };
    turn();
    return () => clearTimeout(timer);
  });
  return () => lit;
}
