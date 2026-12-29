// tip is the page's tooltip: a line about the thing pointed at, for what the thing does not say itself, and the keys that
// do the same, as chips. One bubble for the whole page, above the thing, or under it where there is no room above; never
// off the window. It shows after a short rest of the pointer, or at once with keyboard focus, and hides on a key, a click
// or when the pointer leaves.

import { type Attachment, fromAction } from "svelte/attachments";

const REST = 350; // ms the pointer rests on a thing before its tip comes
const GAP = 8; // px between the thing and its tip, and between the tip and the window's edge
const LOOK =
  "tier floating pointer-events-none fixed top-0 left-0 z-[60] w-max max-w-[min(540px,calc(100vw/var(--zoom)-16px))] px-3 py-2 text-pretty transition-[opacity,visibility]";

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
    addEventListener("keydown", () => hide(), true); // no tip while the user types
  }
  bubble.className = LOOK;
  const { text, keys } = typeof said === "string" ? { text: said, keys: "" } : said;
  // a button's name is a tip only where the window has no room for it on the button
  // biome-ignore lint/performance/useDomNodeTextContent: the text in sight, without what the window hides
  if (!keys && text && node.innerText.trim().toLowerCase() === text.toLowerCase()) return;
  bubble.replaceChildren();
  if (text) bubble.append(text);
  if (keys) {
    // spaces between the chips, so a screen reader says "alt 2", not "alt2"
    const chips = document.createElement("span");
    chips.className = `inline-flex -translate-y-px gap-1 align-middle ${text ? "ml-2" : ""}`;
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
  const under = at.bottom + GAP;
  const top = over >= GAP ? over : under;
  const left = Math.min(Math.max(GAP, at.left + at.width / 2 - size.width / 2), innerWidth - size.width - GAP);
  // the bubble is drawn as big as the page (app.css, tier), and its own lengths are scaled with it
  const zoom = bubble.currentCSSZoom || 1;
  bubble.style.transform = `translate(${Math.round(left) / zoom}px, ${Math.round(top) / zoom}px)`;
  bubble.style.opacity = "1";
  bubble.style.visibility = "visible";
  owner = node;
  node.setAttribute("aria-describedby", bubble.id);
}

function hide(node?: HTMLElement) {
  clearTimeout(timer);
  if (node && owner !== node) return;
  owner?.removeAttribute("aria-describedby");
  owner = undefined;
  if (!bubble) return;
  bubble.style.opacity = "0";
  bubble.style.visibility = "hidden"; // out of a screen reader's page too
}

function attachTip(node: HTMLElement, text: Tip | undefined) {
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
      // the thing changed under the pointer: its tip says the new thing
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

/** tip shows a tip about the element it is on; none, no tip. */
export function tip(text: () => Tip | undefined): Attachment<HTMLElement> {
  return fromAction(attachTip, text);
}
