// The board (typing/Board.svelte) is mounted once, in App.svelte, and stays mounted for the life of the page. A screen
// does not render it: it calls board() with a function that returns what the keys show. When several screens are open at
// the same time (the stats over a round), the one with the highest layer controls the board; within a layer, the newest.

import { type Snippet, untrack } from "svelte";
import { T } from "../core/texts.svelte";
import type { CapState } from "../ui/Cap.svelte";
import type { Caps } from "./caps";

/** Space is the space bar: what it counts, 0..1, with its label. `news`: the label says what the last round changed. */
export type Space = Pick<CapState, "fill" | "cars" | "sign" | "chips" | "tone" | "tip" | "pick"> & {
  label: string;
  news?: boolean;
};

/** spaceName is the space bar's accessible name: its label, and what a press of it does. */
export function spaceName(s?: Space) {
  const does = typeof s?.tip === "string" ? s.tip : s?.tip?.text;
  return [s?.chips?.map((c) => c.text).join(", ") || s?.label || T.name.space, does]
    .filter(Boolean)
    .join(". ")
    .replace("?.", "?");
}

export interface BoardState {
  caps: Caps;
  /** What stands on the label at the top of the board: what to do on the keys now, or a question about them. */
  label?: string | Snippet;
  /** The key to press now. */
  next?: string;
  space?: Space;
  /** False hides the board: the keyboard is off by the setting. */
  shown?: boolean;
  /** Hides the board and brings it back; a screen that needs the board has none. */
  pull?: () => void;
  /** A letter that has just unlocked: the other keys dim and a fingertip shows the reach from the home row. */
  born?: string;
  /** Pulses the bumps on F and J. */
  pulse?: boolean;
  /** The button that shows the finger map; on by default. */
  help?: boolean;
  /** The key in the corner, left of Q; none where neither Tab nor Esc has something of the page's own to do. */
  corner?: Corner;
  /** On a phone the screen has the space bar's label and the corner's key around the text, so the small board leaves them out. */
  counted?: boolean;
  /** The screen shows what is known about the key pointed at (see pointed), so the keys have no tips. */
  explained?: boolean;
  /** The keys to keep bright while the rest are dimmed: the key pointed at and those its marks are on; "" for all. */
  only?: string;
  /** One-time animations (filled keys, changes) play once per event object, not each time a screen is opened again. */
  event?: object;
}

/** Corner is the page's one key beside the letters: Tab begins a round, Esc goes back to it. */
export interface Corner {
  key: "tab" | "esc";
  /** what it does, as its name and its tip */
  name: string;
  press: () => void;
}

export const Layer = { screen: 0, card: 1, page: 2 } as const;

// the key pointed at, set by typing/Board.svelte
let aimed = $state("");
/** pointed is the key under the pointer, focused or pressed on a board that is `explained`; "" for none. */
export const pointed = () => aimed;
export const point = (key: string) => {
  aimed = key;
};

// the keys are off the screen, set by typing/Board.svelte with the other changes of the board
let hidden = $state(false);
/** keysHidden says that the keyboard is hidden: the round then stands in the middle of the room it leaves (App.svelte). */
export const keysHidden = () => hidden;
export const hideKeys = (now: boolean) => {
  hidden = now;
};

let label = $state(0);
/** labelled is how high the label on the board's upper edge is (BoardState.label): a message stands over it. */
export const labelled = () => label;
export const labels = (now: number) => {
  label = now;
};

interface Owner {
  layer: number;
  state: () => BoardState;
}

// a plain list with a signal beside it: in the cleanup of an effect Svelte reads a signal as it was before the change,
// so a screen that unmounts would remove the one mounted in its place
const owners: Owner[] = [];
let changes = 0;
let changed = $state(0);
const notify = () => {
  changed = ++changes;
};

/** board gives the calling component control of the board while it is mounted. */
export function board(layer: number, state: () => BoardState) {
  const owner: Owner = { layer, state };
  $effect.pre(() => {
    owners.push(owner);
    notify();
    return () => {
      owners.splice(owners.indexOf(owner), 1);
      notify();
    };
  });
}

/** boardOwner is the screen that controls the board, or undefined between two screens. */
export function boardOwner(): Owner | undefined {
  void changed;
  let top: Owner | undefined;
  for (const o of owners) if (!top || o.layer >= top.layer) top = o;
  return top;
}

/** ownsBoard tells whether an owner is still mounted. */
export function ownsBoard(owner: Owner): boolean {
  void changed;
  return owners.includes(owner);
}

/** VIEW_MS is the shortest time a screen, the board or the page's look stays before it changes again. */
export const VIEW_MS = 500;

/** settled follows a value, but changes at most once per `ms`: the first change applies at once, a change that comes
 * too soon waits, and only the last one counts. It keeps large areas from flickering when a shortcut is hammered.
 * undefined changes nothing: the last value stays. */
export function settled<T>(want: () => T, ms: number): () => T {
  let value = $state.raw(untrack(want));
  let since = Number.NEGATIVE_INFINITY;
  $effect.pre(() => {
    const to = want();
    if (to === undefined || to === untrack(() => value)) return;
    const apply = () => {
      value = to;
      since = performance.now();
    };
    const wait = since + ms - performance.now();
    if (wait <= 0) {
      apply();
      return;
    }
    const timer = setTimeout(apply, wait);
    return () => clearTimeout(timer);
  });
  return () => value;
}
