// tip is the page's tooltip: a line about the thing pointed at, for what the thing does not say itself, and the keys that
// do the same, as chips. One bubble for the whole page, above the thing or under it where there is no room above, never
// off the window. It shows after a short rest of the pointer, or at once with keyboard focus, and hides on a key, a
// click or when the pointer leaves.

const REST = 350; // ms the pointer rests on a thing before its tip comes
const GAP = 8; // px between the thing and its tip, and between the tip and the window's edge
const LOOK =
  "tier floating pointer-events-none fixed top-0 left-0 z-[60] w-max max-w-[340px] px-3 py-2 text-pretty transition-opacity duration-100";

/** Tip: a line about the thing, the keys that do it ("alt 2", each a chip), or both. */
export type Tip = string | { text?: string; keys: string };

let bubble: HTMLElement | undefined;
let timer = 0;
let owner: HTMLElement | undefined;

function show(node: HTMLElement, said: Tip) {
  if (!bubble) {
    bubble = document.createElement("div");
    bubble.id = "tip";
    bubble.setAttribute("role", "tooltip");
    // drawn first unseen, so its first showing fades in as every later one does
    bubble.style.opacity = "0";
    document.body.append(bubble);
    // no tip while the user types; the arrow keys that change a focused value keep its tip, which says the new one
    addEventListener(
      "keydown",
      (e) => {
        if (!e.key.startsWith("Arrow") || owner !== document.activeElement) hide();
      },
      true,
    );
  }
  bubble.className = LOOK;
  const { text, keys } = typeof said === "string" ? { text: said, keys: "" } : said;
  bubble.replaceChildren();
  if (text) bubble.append(text);
  if (keys) {
    // spaces between the chips, so a screen reader says "alt 2", not "alt2"
    const chips = document.createElement("span");
    chips.className = `inline-flex gap-1 font-mono align-middle ${text ? "ml-2" : ""}`;
    for (const k of keys.split(" ")) {
      const chip = document.createElement("kbd");
      chip.className = "kbd";
      chip.textContent = k;
      chips.append(chip, " ");
    }
    bubble.append(" ", chips);
  }
  const at = node.getBoundingClientRect();
  const size = bubble.getBoundingClientRect();
  const over = at.top - GAP - size.height;
  const top = over >= GAP ? over : at.bottom + GAP;
  const left = Math.min(Math.max(GAP, at.left + at.width / 2 - size.width / 2), innerWidth - size.width - GAP);
  // the bubble is drawn as big as the page (app.css, tier), and its own lengths are scaled with it
  const zoom = bubble.currentCSSZoom || 1;
  bubble.style.transform = `translate(${Math.round(left) / zoom}px, ${Math.round(top) / zoom}px)`;
  bubble.style.opacity = "1";
  owner = node;
  node.setAttribute("aria-describedby", bubble.id);
}

function hide(node?: HTMLElement) {
  clearTimeout(timer);
  if (node && owner !== node) return;
  owner?.removeAttribute("aria-describedby");
  owner = undefined;
  if (bubble) bubble.style.opacity = "0";
}

/** tip shows a tip about the element it is on; none, no tip. */
export function tip(node: HTMLElement, text: Tip | undefined) {
  let now = text;
  // on a move of the pointer, not when a screen changes under a resting one
  const soon = () => {
    if (owner === node) return;
    clearTimeout(timer);
    if (now) timer = window.setTimeout(() => now && show(node, now), REST);
  };
  const focused = () => {
    if (now && node.matches(":focus-visible")) show(node, now);
  };
  const gone = () => hide(node);
  const off = () => hide();
  node.addEventListener("pointermove", soon);
  node.addEventListener("pointerleave", gone);
  node.addEventListener("pointerdown", off);
  node.addEventListener("focus", focused);
  node.addEventListener("blur", gone);
  return {
    update(text: Tip | undefined) {
      now = text;
      // the thing changed under the pointer (a picker stepped): its tip says the new thing
      if (owner === node) now ? show(node, now) : hide(node);
    },
    destroy() {
      hide(node);
      node.removeEventListener("pointermove", soon);
      node.removeEventListener("pointerleave", gone);
      node.removeEventListener("pointerdown", off);
      node.removeEventListener("focus", focused);
      node.removeEventListener("blur", gone);
    },
  };
}
