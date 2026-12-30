// The keys of a card between two rounds (Card.svelte, NextLevel.svelte): it takes the keyboard and stays until one of its
// actions is chosen by its key or with the mouse.

import { letterOf } from "../core/keys";
import { layer, Rank } from "../core/route.svelte";

export interface Action {
  /** the keys that do it, as KeyboardEvent.key; a letter in lower case */
  keys: string[];
  /** the key the button names */
  chip: string;
  label: string;
  go: () => void;
}

// The card opens while the user may still be typing the round before it. No key acts until the card has been open for
// this long, and as long after the last typed character that means nothing here.
const QUIET_MS = 500;

/** cardKeys gives the keyboard to the card that is being made. `row` holds its buttons. */
export function cardKeys(actions: () => Pick<Action, "keys" | "go">[], row: () => HTMLElement | undefined) {
  let actsFrom = performance.now() + QUIET_MS;
  layer(Rank.card, (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Tab") {
      // into the card, wherever the focus was: Tab is also the key for a new round, so it comes here out of habit, and
      // the Enter after it must not press what the page has next
      e.preventDefault();
      row()?.querySelector("button")?.focus();
      return;
    }
    const char = e.key.length === 1;
    const key = char ? letterOf(e).toLowerCase() : e.key;
    const action = actions().find((a) => a.keys.includes(key));
    if (!action && !char) return; // the browser's own key
    e.preventDefault();
    if (!action) {
      actsFrom = Math.max(actsFrom, e.timeStamp + QUIET_MS);
      // typing goes on: the next Space must not press the button Tab came to
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    } else if (!e.repeat && e.timeStamp >= actsFrom) action.go();
  });
}
