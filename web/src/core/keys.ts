// The keys: which finger types each and in what colour, and the character a key press gives.

import type { Key } from "./api-types";
import { app } from "./state.svelte";

/** fingerOf is the finger that types ch, by its code; "" while the layout is not here. */
export const fingerOf = (ch: string): string => app.layout?.rows.flat().find((k) => k.char === ch)?.finger ?? "";

/** fingerColor is the colour of that finger; undefined while the layout is not here. What wears it makes its own shades
 * of it for the page, dark or light (app.css, hue). */
export const fingerColor = (ch: string) => app.layout?.fingers[fingerOf(ch)]?.color;

/** inkOf is the colour of a letter that counted: its finger's, dark or light enough to be read. */
export const inkOf = (ch: string) => `oklch(from ${fingerColor(ch)} var(--lit-ink))`;
/** aimInkOf is the same colour as quiet as the text to come. */
export const aimInkOf = (ch: string) => `oklch(from ${fingerColor(ch)} var(--aim-ink))`;

/** homeKey is where the finger that types ch rests: its key on the home row (an index finger's bumped one). */
export function homeKey(rows: Key[][], ch: string): string {
  const finger = rows.flat().find((k) => k.char === ch)?.finger;
  const mine = rows[1]?.filter((k) => k.finger === finger) ?? [];
  return (mine.find((k) => k.home) ?? mine[0])?.char ?? "";
}

/** letterOf is the character a key press types. A Latin layout (US, Polish, German...) gives its own letter. A
 * layout of another script (Russian, Ukrainian, Greek...) gives the Latin letter of the key pressed, so the lessons
 * go on without switching the system's layout; a capital stays a capital, as on a Latin layout. Such a layout
 * may put a sign where QWERTY has a letter (Greek ; and Hebrew / on Q): once its letters have said the layout is
 * another script's, that key gives its Latin letter too. On a Latin layout a sign stays a sign: AZERTY's comma,
 * where QWERTY has M, is no m. A letter AltGr gives (ą, ß) is no key's own letter: it stays as it is, and types
 * nothing here. */
export function letterOf(e: Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "altKey" | "getModifierState">): string {
  const key = e.key;
  const altGr = e.getModifierState?.("AltGraph") || (e.ctrlKey && e.altKey);
  const latin = /^Key([A-Z])$/.exec(e.code)?.[1];
  if (altGr || !latin || key.length !== 1) return key;
  if (/^\p{L}$/u.test(key)) foreign = !/^\p{Script=Latin}$/u.test(key);
  else if (/^\p{N}$/u.test(key)) return key;
  if (!foreign) return key;
  return key === key.toLowerCase() ? latin.toLowerCase() : latin;
}

// the layout's script as its last letter said: a sign on a letter key is a letter only on another script's layout
let foreign = false;

/** typed is the character that a key press gives an exercise, in lower case; "" for a shortcut, a key held
 * down and a key that types nothing. The page and its buttons do not get it: Space neither scrolls nor presses a button. */
export function typed(e: KeyboardEvent): string {
  if (e.altKey || e.ctrlKey || e.metaKey || e.key.length !== 1) return "";
  e.preventDefault();
  if (e.repeat) return "";
  // the focus goes back to the exercise: a button that keeps it takes the space, and no key is lit meanwhile
  if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body)
    document.activeElement.blur();
  return letterOf(e).toLowerCase();
}
