// The colours a key wears: its finger's colour, the one colour system besides the accent.

import type { Key } from "./api-types";
import { app } from "./state.svelte";

const NONE = "#a3abb5";

/** fingerColor is the colour of the finger that types ch. */
export function fingerColor(ch: string): string {
  const key = app.layout?.rows.flat().find((k) => k.char === ch);
  return (key && app.layout?.fingers[key.finger]?.color) ?? NONE;
}

/** homeKey is where the finger that types ch rests: its key on the home row (an index finger's bumped one). */
export function homeKey(rows: Key[][], ch: string): string {
  const finger = rows.flat().find((k) => k.char === ch)?.finger;
  const mine = rows[1]?.filter((k) => k.finger === finger) ?? [];
  return (mine.find((k) => k.home) ?? mine[0])?.char ?? "";
}

/** letterOf is the character a key press types. A Latin layout (US, Polish, German...) gives its own letter. A
 * layout of another script (Russian, Ukrainian, Greek...) gives the Latin letter of the key pressed, so the lessons
 * go on without switching the system's layout; a capital stays a capital, as on a Latin layout. A letter AltGr
 * gives (ą, ß) is no key's own letter: it stays as it is, and types nothing here. */
export function letterOf(e: Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "altKey" | "getModifierState">): string {
  const key = e.key;
  const altGr = e.getModifierState?.("AltGraph") || (e.ctrlKey && e.altKey);
  if (!/^\p{L}$/u.test(key) || /^\p{Script=Latin}$/u.test(key) || altGr) return key;
  const latin = /^Key([A-Z])$/.exec(e.code)?.[1];
  if (!latin) return key;
  return key === key.toLowerCase() ? latin.toLowerCase() : latin;
}
