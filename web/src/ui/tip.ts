// tip is the page's tooltip: a line about the thing pointed at, for what the thing does not say itself. One bubble for
// the whole page, above the thing, or under it where there is no room above; never off the window. It shows after a short
// rest of the pointer, or at once with keyboard focus, and hides on a key, a click or when the pointer leaves.

import { type Attachment, fromAction } from "svelte/attachments";

const REST = 350; // ms the pointer rests on a thing before its tip comes
const NEXT = 250; // ms after one tip in which the tip of the next thing comes at once
const GAP = 8; // px between the thing and its tip, and between the tip and the window's edge
const LOOK =
  "tier floating pointer-events-none fixed top-0 left-0 z-[60] w-max max-w-[min(540px,calc(100vw/var(--zoom)-16px))] px-3 py-2 text-pretty transition-[opacity,visibility]";

let bubble: HTMLElement | undefined;
let timer = 0;
let owner: HTMLElement | undefined;
let hidden = Number.NEGATIVE_INFINITY; // when the last tip went

function show(node: HTMLElement, text: string) {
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
  // a button's name is a tip only where the window has no room for it on the button
  // biome-ignore lint/performance/useDomNodeTextContent: the text in sight, without what the window hides
  if (node.innerText.trim().toLowerCase() === text.toLowerCase()) return;
  bubble.textContent = text;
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
  if (owner) hidden = performance.now();
  owner?.removeAttribute("aria-describedby");
  owner = undefined;
  if (!bubble) return;
  bubble.style.opacity = "0";
  bubble.style.visibility = "hidden"; // out of a screen reader's page too
}

function attachTip(node: HTMLElement, text: string | undefined, press: boolean) {
  let now = text;
  // on a move of the pointer, not when a screen changes under a resting one
  const soon = () => {
    if (owner === node) return;
    clearTimeout(timer);
    if (now) timer = window.setTimeout(() => now && show(node, now), performance.now() - hidden < NEXT ? 0 : REST);
  };
  const focused = () => {
    if (now && node.matches(":focus-visible")) show(node, now);
  };
  const gone = () => hide(node);
  const off = (e: Event) => {
    if (!press) return hide();
    e.preventDefault(); // no focus, which a click gives up again (App.svelte), and the tip with it
    clearTimeout(timer);
    if (now) show(node, now);
  };
  node.addEventListener("pointermove", soon);
  node.addEventListener("pointerleave", gone);
  node.addEventListener("mousedown", off);
  node.addEventListener("focus", focused);
  node.addEventListener("blur", gone);
  return {
    update(text: string | undefined) {
      now = text;
      // the thing changed under the pointer: its tip says the new thing
      if (owner === node) now ? show(node, now) : hide(node);
    },
    destroy() {
      hide(node);
      node.removeEventListener("pointermove", soon);
      node.removeEventListener("pointerleave", gone);
      node.removeEventListener("mousedown", off);
      node.removeEventListener("focus", focused);
      node.removeEventListener("blur", gone);
    },
  };
}

/** tip shows a tip about the element it is on; none, no tip. With `press` a press shows it too: the element is there for
 * its tip alone. */
export function tip(text: () => string | undefined, press = false): Attachment<HTMLElement> {
  return fromAction((node: HTMLElement, now: string | undefined) => attachTip(node, now, press), text);
}
