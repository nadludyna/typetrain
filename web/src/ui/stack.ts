// stack is for an element whose children take turns in one place (app.css, the `stack` utility): the screens above
// the board. A new child fades in by CSS, and a child with the class `under` is covered and faded out. This action
// fades out a child that Svelte has removed: the removed nodes are put back for a moment as an inert picture, so
// the component behind them is already gone and cannot take keys or show stale data. There is at most one picture,
// whatever the speed of switching.

import { EASE, reduced } from "../core/motion";

const WAIT = 60; // ms, before the fade-in of `stack` in app.css
const IN = 180;
const OUT = 90;

export function stack(node: HTMLElement) {
  const added = new WeakMap<Node, number>();
  let picture: HTMLElement | undefined;

  const watcher = new MutationObserver((changes) => {
    const now = performance.now();
    const gone: HTMLElement[] = [];
    for (const change of changes) {
      for (const n of change.addedNodes) added.set(n, now);
      for (const n of change.removedNodes) {
        if (!(n instanceof HTMLElement) || n.isConnected) continue;
        if (!n.matches(".picture, .under, .invisible")) gone.push(n);
      }
    }
    // a child removed while it was still fading in starts to fade out from there, not from full opacity
    const from = Math.min(1, ...gone.map((n) => (now - (added.get(n) ?? 0) - WAIT) / IN));
    if (!gone.length || from < 0.1 || reduced()) return;
    picture?.remove();
    picture = document.createElement("div");
    picture.className = "picture";
    picture.inert = true;
    picture.ariaHidden = "true";
    picture.append(...gone);
    // the picture is not the screen any more: nothing may find it by its role, id or data attributes. The ids inside a
    // drawing stay: its shapes are filled by url(#id)
    for (const el of picture.querySelectorAll("*")) {
      for (const name of el.getAttributeNames())
        if ((name === "id" && el instanceof HTMLElement) || name === "role" || name.startsWith("data-"))
          el.removeAttribute(name);
    }
    node.append(picture);
    const old = picture;
    old.animate([{ opacity: from }, { opacity: 0 }], { duration: OUT, easing: EASE, fill: "forwards" }).onfinish = () =>
      old.remove();
  });
  watcher.observe(node, { childList: true });
  return { destroy: () => watcher.disconnect() };
}
