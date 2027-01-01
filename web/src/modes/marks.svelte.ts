// What the line under the text knows of the round and the row over the text shows: the letter of Learn (Way.svelte,
// Letter.svelte) and the level of Reinforce (Pace.svelte, Level.svelte).

/** Aim is what the round on the screen is about. */
export interface Aim {
  letter: string;
  /** its first round, its second one, from memory, or one more when every letter is full */
  step: "new" | "memory" | "again";
}

class Marks {
  /** null before the first words have come */
  aim = $state.raw<Aim | null>(null);
  /** how full its letter is, in %; null before the line has come */
  letter = $state.raw<number | null>(null);
  /** how full the level of Reinforce is, in %; null before its line has come */
  fill = $state.raw<number | null>(null);
  /** the level of Reinforce that the last round passed; null once the next round is there */
  passed = $state.raw<number | null>(null);
  /** the pairs of letters the words of Reinforce's round were chosen for */
  hard = $state.raw<string[]>([]);
}

export const marks = new Marks();
