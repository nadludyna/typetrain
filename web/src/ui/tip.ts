// tip is the page's own tooltip: a word or a line about the thing pointed at,
// for what the thing does not say itself (what a row of dots counts, what a
// click on a letter does). One bubble for the whole page, over the thing or
// under it where there is no room over, never off the window. It comes after
// a short rest of the pointer, or with the keyboard's focus, and goes with a
// key, a click or the pointer. A tip can name the keys that do the thing, as
// the footer names its own: chips after the words.

const REST = 350; // ms the pointer rests on a thing before its tip comes
const GAP = 8; // px between the thing and its tip, and between the tip and the window's edge
const LOOK =
  "pointer-events-none fixed top-0 left-0 z-[60] max-w-[340px] rounded-lg border border-line bg-raised px-3 py-2 font-ui text-[13px] leading-snug font-medium text-pretty text-ink shadow-[0_8px_24px_rgb(0_0_0/.45)] transition-opacity duration-100";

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
  bubble.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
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
  const soon = () => {
    clearTimeout(timer);
    if (now) timer = window.setTimeout(() => now && show(node, now), REST);
  };
  const focused = () => {
    if (now && node.matches(":focus-visible")) show(node, now);
  };
  const gone = () => hide(node);
  const off = () => hide();
  node.addEventListener("pointerenter", soon);
  node.addEventListener("pointerleave", gone);
  node.addEventListener("pointerdown", off);
  node.addEventListener("focus", focused);
  node.addEventListener("blur", gone);
  node.addEventListener("keydown", off);
  return {
    update(text: Tip | undefined) {
      now = text;
      // the thing changed under the pointer (a picker stepped): its tip says the new thing
      if (owner === node) now ? show(node, now) : hide(node);
    },
    destroy() {
      hide(node);
      node.removeEventListener("pointerenter", soon);
      node.removeEventListener("pointerleave", gone);
      node.removeEventListener("pointerdown", off);
      node.removeEventListener("focus", focused);
      node.removeEventListener("blur", gone);
      node.removeEventListener("keydown", off);
    },
  };
}
