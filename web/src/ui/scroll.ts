// In a small or zoomed window a screen above the board can be taller than its place and scrolls there (the class scrolls in
// app.css). The browser gives the scroll keys to such a box only when the focus is in it, and most of these screens have
// nothing to focus, so without this only the mouse could reach their lower part.

const LINE = 40; // px, one press of an arrow key

/** scrollKey scrolls the box with a scroll key. At the end of the box, or with the focus on something that uses the arrow
 * keys itself, the browser gets the key and scrolls the page. */
export function scrollKey(e: KeyboardEvent, box: Element | null | undefined) {
  if (!box || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  const page = box.clientHeight * 0.9;
  const by = { PageDown: page, PageUp: -page, ArrowDown: LINE, ArrowUp: -LINE }[e.key];
  if (!by || (Math.abs(by) === LINE && document.activeElement !== document.body)) return;
  const was = box.scrollTop;
  box.scrollBy(0, by);
  if (box.scrollTop !== was) e.preventDefault();
}
