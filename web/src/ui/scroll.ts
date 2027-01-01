// In a small or zoomed window a screen above the board can be taller than its place and scrolls there (the class scrolls in
// app.css). The browser gives the scroll keys to such a box only when the focus is in it, and most of these screens have
// nothing to focus, so without this only the mouse could reach their lower part.

const LINE = 40; // px, one press of an arrow key
const PAGE = 0.9; // of the box's height
const KEYS: Record<string, { lines: number } | { pages: number }> = {
  PageDown: { pages: 1 },
  PageUp: { pages: -1 },
  ArrowDown: { lines: 1 },
  ArrowUp: { lines: -1 },
};

/** scrollKey scrolls the box with a scroll key. At the end of the box, or with the focus on something that uses the arrow
 * keys itself, the browser gets the key and scrolls the page. Every key of a round comes here too, so the box is measured
 * only for a scroll key: to measure it makes the browser lay the page out at once. */
export function scrollKey(e: KeyboardEvent, box: Element | null | undefined) {
  const by = KEYS[e.key];
  if (!by || !box || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  if ("lines" in by && document.activeElement !== document.body) return;
  const was = box.scrollTop;
  box.scrollBy(0, "lines" in by ? by.lines * LINE : by.pages * PAGE * box.clientHeight);
  if (box.scrollTop !== was) e.preventDefault();
}
