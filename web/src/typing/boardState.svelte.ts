// The board (typing/Board.svelte) is mounted once, in App.svelte, and stays mounted for the life of the page. A screen
// does not render it: it calls board() with a function that returns what the keys show. When several screens are open at
// the same time (a card over a round), the one with the highest layer controls the board; within a layer, the newest.

/** What a screen puts on the board. The keys themselves are the same everywhere: every letter in its finger's colour. */
export interface BoardState {
  /** The letters to be found from memory: their keys do not show them. */
  unnamed?: string;
  /** The key to press now. */
  next?: string;
  /** False hides the board: there is nothing to press (the first visit's question, Progress). */
  shown?: boolean;
  /** The bumps on F and J, and whether they pulse. Without it the keys have none. */
  pulse?: boolean;
  /** How much of each letter's key has its colour, 0 to 1: how well the typist has it. Without it every key is whole. */
  fills?: Readonly<Record<string, number>>;
}

export const Layer = { screen: 0, card: 1 } as const;

// the keys are off the screen, set by typing/Board.svelte with the other changes of the board
let hidden = $state(false);
/** keysHidden says that the keyboard is off the screen: the question has its room too (App.svelte). */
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
