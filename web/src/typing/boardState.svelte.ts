// The board (typing/Board.svelte) is mounted once, in App.svelte, and stays mounted for the life of the page. A screen
// does not render it: it calls board() with a function that returns what the keys show. When several screens are open at
// the same time (a card over a round), the one with the highest layer controls the board; within a layer, the newest.

import { untrack } from "svelte";
import type { Caps } from "./caps";

/** What a screen puts on the board. */
export interface BoardState {
  caps: Caps;
  /** The key to press now. */
  next?: string;
  /** False hides the board: the keyboard is off by the setting. */
  shown?: boolean;
  /** Hides the keyboard or shows it again: the key in the bottom right corner does it. Without it there is no such key. */
  toggle?: () => void;
  /** The fingertips lie on the keys (typing/Fingers.svelte). */
  fingers?: boolean;
  /** Hides or shows them: stands next to the hide-keyboard key on the bottom row. */
  hands?: { shown: boolean; toggle: () => void };
  /** Pulses the bumps on F and J. */
  pulse?: boolean;
  /** No fingers' colours: for a typist who knows the fingers (Reinforce). */
  plain?: boolean;
  /** The one-time animation of a letter that has opened plays once per event object, not each time a screen is opened again. */
  event?: object;
}

export const Layer = { screen: 0, card: 1 } as const;

// the keys are off the screen, set by typing/Board.svelte with the other changes of the board
let hidden = $state(false);
/** keysHidden says that the keyboard is hidden: the round then stands in the middle of the room it leaves (App.svelte). */
export const keysHidden = () => hidden;
export const hideKeys = (now: boolean) => {
  hidden = now;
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

const LIT_MS = 500;

/** paced limits a light: the same thing is lit twice a second at most, and nothing is lit while it waits for its time. */
export function paced(want: () => string): () => string {
  const at = new Map<string, number>(); // when each thing was last lit
  let lit = $state("");
  $effect.pre(() => {
    const key = want();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const turn = () => {
      const was = untrack(() => lit);
      if (key === was) return;
      const now = performance.now();
      const due = key ? (at.get(key) ?? Number.NEGATIVE_INFINITY) + LIT_MS : now;
      const to = now >= due ? key : "";
      lit = to;
      if (to) at.set(to, now);
      if (to !== key) timer = setTimeout(turn, due - now);
    };
    turn();
    return () => clearTimeout(timer);
  });
  return () => lit;
}
