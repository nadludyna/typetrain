// The steps of Basics: which keys each one asks for, and where they stand in its picture. A step is a few rounds, and no
// two rounds of it are the same. The drawing is in screens/basics/, the play in screens/Basics.svelte.

/** Step is one exercise: every finger finds its key at home; one finger up, down and back home, over all the letters. */
export type Step = "hands" | "ladder";

export const STEPS: readonly Step[] = ["hands", "ladder"];
/** LAST is the step that the end comes after. */
export const LAST: Step = "ladder";

/** Place is what Basics can show: a step, or the end with the way on to Learn. */
export type Place = Step | "end";

// The keys under the fingers from pinky to pinky, with the thumbs in the middle. The right pinky has P in every row: the
// keys beside L and M are signs, and nothing here teaches them
export const HOME = "asdf jklp";
const THUMBS = 4; // their place in a row

export const LETTERS = "abcdefghijklmnopqrstuvwxyz";

/** OPEN is the keys lit on the board in each step: those it asks for. */
export const OPEN: Record<Step, string> = {
  hands: "asdfjklp",
  ladder: LETTERS,
};

/** One finger up and down from home and straight back, two or three fingers a round; the index fingers' reach to the
 * middle of the keyboard; then all of it once more, so that every letter comes twice. */
const LADDERS = [
  "frfvfdedcd",
  "jujmjkiklolp",
  "swsxsaqaza",
  "fgftfbjhjyjn",
  "aqazswsxdedc",
  "jujyjnkikolo",
  "frftgfvbjhjm",
];

/** Progress is how far Basics has come. The browser keeps it, so a look at another mode does not lose it. */
export interface Progress {
  /** the open step, or the end */
  step: Place;
  /** its rounds typed through */
  round: number;
  /** the steps typed through to the end */
  done: Step[];
}

/** progressOf reads what the browser kept. A value that Basics cannot have, or one kept by an older page, which numbered
 * the steps, starts from the beginning. At a step that only an older page had ("games", "wave", "words") it is the end
 * once the last step is done, else the first step not done. A step that had more rounds then starts from its first. */
export function progressOf(kept: unknown): Progress {
  const has = new Map<string, unknown>(typeof kept === "object" && kept ? Object.entries(kept) : []);
  const { step, round, done } = Object.fromEntries(has);
  const steps = STEPS.filter((id) => Array.isArray(done) && done.includes(id));
  if (step === "end" || step === "games" || step === "wave" || step === "words")
    return {
      step: steps.includes(LAST) ? "end" : (STEPS.find((s) => !steps.includes(s)) ?? "end"),
      round: 0,
      done: steps,
    };
  const id = STEPS.find((s) => s === step);
  if (!id || !Number.isInteger(round) || Number(round) < 0) return { step: "hands", round: 0, done: [] };
  return { step: id, round: Number(round) < rounds(id).length ? Number(round) : 0, done: steps };
}

export type Rand = () => number;

/** shuffled gives the items in a random order. */
function shuffled<T>(xs: Iterable<T>, rand: Rand): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1)) % (i + 1);
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

const PAIRS = [3, 2, 1, 0]; // the fingers of a hand, from the index out
/** apart goes from the index fingers out to the pinkies, a finger of the left hand and then the same of the right. */
const apart = (row: string) => PAIRS.map((i) => `${row[i]}${row[2 * THUMBS - i]}`).join("");

/** rounds makes the rounds of a step: each is the keys to press, in order. rand is Math.random but for tests. */
export function rounds(step: Step, rand: Rand = Math.random): string[] {
  switch (step) {
    case "hands":
      return [apart(HOME), HOME, shuffled(HOME, rand).join("")];
    case "ladder":
      return [...LADDERS];
  }
}

/** Spot is where a key stands in the picture: 0 to 1 from the left and from the top. */
export interface Spot {
  x: number;
  y: number;
}

const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

/** spots is where the keys of a round stand. */
export function spots(step: Step, round: string): Spot[] {
  return [...round].map((ch, i) => {
    if (step === "ladder") return { x: i / (round.length - 1), y: ROWS.findIndex((keys) => keys.includes(ch)) / 2 };
    return { x: i / (round.length - 1), y: 0.5 };
  });
}
