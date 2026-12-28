// The board (typing/Board.svelte) is mounted once, in App.svelte, and stays mounted for the life of the page. A screen
// does not render it: it calls board() with a function that returns what the keys show. When several screens are open at
// the same time (the stats over a round), the one with the highest layer controls the board; within a layer, the newest.

import { type Snippet, untrack } from "svelte";
import { T } from "../core/texts.svelte";
import type { CapState } from "../ui/Cap.svelte";
import type { Caps } from "./caps";

/** Space is the space bar: what it counts, 0..1, with its label. */
export type Space = Pick<CapState, "fill" | "sign" | "title" | "tip" | "pick" | "strong"> & {
  label: string;
};

/** spaceName is the space bar's accessible name: its label, and what a press of it does. */
export function spaceName(s?: Space) {
  const does = typeof s?.tip === "string" ? s.tip : s?.tip?.text;
  return [[s?.title, s?.label || T.name.space].filter(Boolean).join(" "), does]
    .filter(Boolean)
    .join(". ")
    .replace("?.", "?");
}

/** What a screen puts on the board: what the keys show, or a panel on the board's back. */
export type OnBoard = BoardState | { panel: Snippet };

export interface BoardState {
  caps: Caps;
  /** The key to press now. */
  next?: string;
  /** The wrong key pressed last: red for half a second or longer. */
  miss?: string;
  space?: Space;
  /** False hides the board: the keyboard is off by the setting. */
  shown?: boolean;
  /** A letter that has just unlocked: the other keys dim and a fingertip shows the reach from the home row. */
  born?: string;
  /** Pulses the bumps on F and J. */
  pulse?: boolean;
  /** The way back, on the key in the corner, left of Q: what Esc does. */
  back?: () => void;
  /** The screen shows what is known about the key pointed at (see pointed), so the keys have no tips. */
  explained?: boolean;
  /** The keys to keep bright while the rest are dimmed: the key pointed at and those its marks are on; "" for all. */
  only?: string;
  /** One-time animations (filled keys, changes) play once per event object, not each time a screen is opened again. */
  event?: object;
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

interface Owner {
  layer: number;
  state: () => OnBoard;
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
export function board(layer: number, state: () => OnBoard) {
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

const LIT_MS = 500;

/** paced limits a light: the same thing is lit twice a second at most, and nothing is lit while it waits for its time.
 * `at` is when each thing was last lit: two lights given the same map share one limit. `stay` is the shortest time in ms
 * between two changes of this light, as in settled. */
export function paced(want: () => string, at = new Map<string, number>(), stay = 0): () => string {
  let lit = $state("");
  let since = Number.NEGATIVE_INFINITY; // the last change
  $effect.pre(() => {
    const key = want();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const turn = () => {
      const was = untrack(() => lit);
      if (key === was) return;
      const now = performance.now();
      const due = key ? (at.get(key) ?? Number.NEGATIVE_INFINITY) + LIT_MS : now;
      if (now >= since + stay) {
        const to = now >= due ? key : "";
        if (to !== was) {
          lit = to;
          since = now;
          if (to) at.set(to, now);
        }
        if (to === key) return;
      }
      timer = setTimeout(turn, Math.max(since + stay, due) - now);
    };
    turn();
    return () => clearTimeout(timer);
  });
  return () => lit;
}
