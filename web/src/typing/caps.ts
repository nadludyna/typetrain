// What the keys show in each mode. The keyboard is the map of the hands: which keys are in play, in their
// fingers' colours (Keyboard.svelte) but for Reinforce. How well a letter goes in Learn is said over the text
// (modes/Path.svelte).

import { app } from "../core/state.svelte";
import type { CapState } from "../ui/Cap.svelte";

export type Caps = Record<string, CapState>;

/** looks is everything a key shows, as text to compare; the action is left out. */
const looks = (cap: CapState) => JSON.stringify({ ...cap, pick: !!cap.pick });

/** unchanged takes the keys of `before` that show the same as in `now`, so a key press updates only the keys it
 * changes. The actions are not compared: use it only between two states of one screen. */
export function unchanged(before: Caps, now: Caps): Caps {
  const out: Caps = {};
  for (const [key, cap] of Object.entries(now)) {
    const old = before[key];
    out[key] = old && looks(old) === looks(cap) ? old : cap;
  }
  return out;
}

/** learnCaps shows the open letters; the rest are locked. */
export const learnCaps = (): Caps =>
  Object.fromEntries((app.learn?.letters ?? []).map((l) => [l.char, { closed: !l.open }]));

/** practiceCaps shows every letter that the words of the level have. */
export function practiceCaps(): Caps {
  const absent = app.practice?.absent[app.practice.standing.level - 1] ?? "";
  return Object.fromEntries(
    (app.practice?.letters ?? []).map((l) => [l.char, { closed: !l.count && absent.includes(l.char) }]),
  );
}

/** fullCaps opens these keys and leaves the rest locked. */
export const fullCaps = (keys: Iterable<string>): Caps => Object.fromEntries([...keys].map((k) => [k, {}]));

/** unlabelled takes the letters off these keys and leaves the keys open. */
export const unlabelled = (caps: Caps, keys: string): Caps =>
  Object.fromEntries(Object.entries(caps).map(([ch, cap]) => [ch, keys.includes(ch) ? { ...cap, label: "" } : cap]));
