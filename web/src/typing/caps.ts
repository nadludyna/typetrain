// What the keys show in each mode. The keyboard is the map of the hands: which keys are in play, in their
// fingers' colours (Keyboard.svelte) but for Reinforce. How well a letter goes in Learn is said over the text
// (modes/Path.svelte).

import { app } from "../core/state.svelte";
import { T } from "../core/texts.svelte";
import { slipsOf } from "../modes/learn";
import { speedGoal } from "../modes/practice";
import type { RoundResult } from "../modes/result";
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

/** named is a key in words, for a screen reader: its letter and its tip. */
const named = (char: string, tip?: string) => [char.toUpperCase(), tip].filter(Boolean).join(". ");

/** learnCaps shows the open letters; the rest are locked. Pointing at one tells which keys are hit instead of it. */
export const learnCaps = (): Caps =>
  Object.fromEntries(
    (app.learn?.letters ?? []).map((l) => {
      const tip = slipsOf(l.char) || undefined;
      return [l.char, l.open ? { tip, name: named(l.char, tip) } : { closed: true, name: named(l.char) }];
    }),
  );

/** practiceCaps shows every letter that the words of the level have, and how far each is to the speed goal: once all of
 * them are there and the rounds are fast enough, the goal goes up. Pointing at one tells how long it takes and which
 * keys are hit instead of it; after a round (`landed`), its slow pairs too. */
export function practiceCaps(landed: RoundResult | null = null): Caps {
  const measured = speedGoal() !== undefined;
  const absent = app.practice?.absent[app.practice.standing.level - 1] ?? "";
  return Object.fromEntries(
    (app.practice?.letters ?? []).map((l) => {
      const ms = Math.round(l.avgMs);
      const pairs = (landed?.pairs ?? []).filter((p) => p.pair.includes(l.char));
      const tip =
        [
          ms ? `${ms} ${T.live.ms}.` : "",
          ...pairs.map(({ pair, now, misses }) =>
            misses ? `${pair}: ${T.letter.missed(now)}.` : `${pair}: ${Math.round(now)} ${T.live.ms}.`,
          ),
          slipsOf(l.char),
        ]
          .filter(Boolean)
          .join(" ") || undefined;
      // short of the goal the key is never whole: it is close at most
      const charge = !measured || !l.count ? undefined : l.done ? 1 : Math.min(l.level / 100, 0.9);
      return [l.char, { closed: !l.count && absent.includes(l.char), charge, tip, name: named(l.char, tip) }];
    }),
  );
}

/** quiet takes the tips off the keys: a card between two rounds has nothing to point at on the board. */
export const quiet = (caps: Caps): Caps =>
  Object.fromEntries(Object.entries(caps).map(([key, { closed }]) => [key, { closed }]));

/** fullCaps opens these keys and leaves the rest locked. */
export const fullCaps = (keys: Iterable<string>): Caps => Object.fromEntries([...keys].map((k) => [k, {}]));

/** unlabelled takes the letters off these keys and leaves the keys open. */
export const unlabelled = (caps: Caps, keys: string): Caps =>
  Object.fromEntries(Object.entries(caps).map(([ch, cap]) => [ch, keys.includes(ch) ? { ...cap, label: "" } : cap]));
