// The steps of Basics: which keys each one asks for, and where they stand in its picture. A step is a few rounds, and no
// two rounds of it are the same. The drawing is in screens/basics/, the play in screens/Basics.svelte.

/** Step is one exercise: every finger finds its key; a roll over all fingers; the same finger of both hands in turn; one
 * finger up, down and back home; a sequence repeated from memory; whole words. */
export type Step = "hands" | "wave" | "mirror" | "ladder" | "echo" | "words";

export const STEPS: readonly Step[] = ["hands", "wave", "mirror", "ladder", "echo", "words"];

// The keys under the fingers from pinky to pinky, with the thumbs in the middle. The right pinky has P in every row: the
// keys beside L and M are signs, and nothing here teaches them
export const HOME = "asdf jklp";
export const TOP = "qwer uiop";
const THUMBS = 4; // their place in a row

const LETTERS = "abcdefghijklmnopqrstuvwxyz";

/** OPEN is the keys lit on the board in each step: those it asks for. */
export const OPEN: Record<Step, string> = {
  hands: "asdfjklpqweruio",
  wave: "asdfjklpqweruio",
  mirror: "asdfjklpqweruio",
  ladder: LETTERS,
  echo: LETTERS,
  words: LETTERS,
};

/** One finger up and down from home and straight back, two or three fingers a round; the last round is the index fingers'
 * reach to the middle of the keyboard. */
const LADDERS = ["frfvfdedcd", "jujmjkiklolp", "swsxsaqaza", "fgftfbjhjyjn"];

/** the letters of each finger: a sequence to remember asks no finger twice */
const FINGERS = ["qaz", "wsx", "edc", "rfvtgb", "yhnujm", "ik", "ol", "p"];
const ECHOES = [3, 3, 4, 5]; // letters to remember in each round

/** One word of each group: together they use every finger. The last word is the longest. */
const WORDS = [
  ["park", "plan", "apple", "paper"],
  ["wolf", "slow", "solo", "snow"],
  ["dice", "like", "kind", "nice"],
  ["jump", "jam", "just", "job"],
  ["maze", "zebra", "quiz", "pizza"],
  ["typetrain"],
];

/** Progress is how far Basics has come. The browser keeps it, so a look at another mode does not lose it. */
export interface Progress {
  /** the open step, or STEPS.length once the last one is behind and Learn is not opened yet */
  step: number;
  /** its rounds typed through */
  round: number;
  /** the steps typed through to the end */
  done: number[];
}

/** progressOf reads what the browser kept: a value that Basics cannot have, or one kept by an older page with other
 * steps, starts from the beginning. */
export function progressOf(kept: unknown): Progress {
  const has = new Map<string, unknown>(typeof kept === "object" && kept ? Object.entries(kept) : []);
  const { step, round, done } = Object.fromEntries(has);
  const within = (n: unknown, end: number) =>
    Number.isInteger(n) && Number(n) >= 0 && Number(n) < end ? Number(n) : -1;
  const at = within(step, STEPS.length + 1);
  const id = STEPS[at];
  const played = within(round, id ? rounds(id).length : 1);
  if (at < 0 || played < 0) return { step: 0, round: 0, done: [] };
  return {
    step: at,
    round: played,
    done: STEPS.flatMap((_, i) => (Array.isArray(done) && done.includes(i) ? [i] : [])),
  };
}

type Rand = () => number;

const pick = <T>(xs: readonly T[], rand: Rand): T => xs[Math.floor(rand() * xs.length) % xs.length] as T;

/** shuffled gives the items in a random order. */
function shuffled<T>(xs: Iterable<T>, rand: Rand): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1)) % (i + 1);
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

const back = (row: string) => [...row].reverse().join("");
const PAIRS = [3, 2, 1, 0]; // the fingers of a hand, from the index out
/** apart goes from the index fingers out to the pinkies, a finger of the left hand and then the same of the right. */
const apart = (row: string) => PAIRS.map((i) => `${row[i]}${row[2 * THUMBS - i]}`).join("");
/** together comes from the pinkies in to the index fingers. */
const together = (row: string) =>
  [...PAIRS]
    .reverse()
    .map((i) => `${row[i]}${row[2 * THUMBS - i]}`)
    .join("");

/** rounds makes the rounds of a step: each is the keys to press, in order. rand is Math.random but for tests. */
export function rounds(step: Step, rand: Rand = Math.random): string[] {
  switch (step) {
    case "hands":
      return [apart(HOME), shuffled(HOME, rand).join(""), shuffled(TOP, rand).join("")];
    case "wave":
      return [HOME, back(HOME), TOP, back(TOP)];
    case "mirror":
      return [apart(HOME), together(HOME), apart(TOP), together(TOP)];
    case "ladder":
      return [...LADDERS];
    case "echo":
      return ECHOES.map((n) =>
        shuffled(FINGERS, rand)
          .slice(0, n)
          .map((keys) => pick([...keys], rand))
          .join(""),
      );
    case "words":
      return WORDS.map((group) => `${pick(group, rand)} `);
  }
}

/** Spot is where a key stands in the picture: 0 to 1 from the left and from the top. */
export interface Spot {
  x: number;
  y: number;
}

const ARCH = [0.82, 0.3, 0, 0.4, 1]; // how far down each finger's tip is, from the pinky to the thumb
const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const APART = { echo: 0.12, words: 0.085 }; // between two keys of a sequence to remember, or of a word

/** spots is where the keys of a round stand. A finger's place is the same in every round of a roll and of the mirror, so
 * the hand sees which way it goes. */
export function spots(step: Step, round: string): Spot[] {
  const row = [...round].some((ch) => TOP.includes(ch) && ch !== "p" && ch !== " ") ? TOP : HOME;
  return [...round].map((ch, i) => {
    const slot = row.indexOf(ch) / (row.length - 1);
    if (step === "wave") return { x: slot, y: ARCH[THUMBS - Math.abs(row.indexOf(ch) - THUMBS)] ?? 1 };
    if (step === "mirror") return { x: slot, y: Math.floor(i / 2) / (PAIRS.length - 1) };
    if (step === "ladder") return { x: i / (round.length - 1), y: ROWS.findIndex((keys) => keys.includes(ch)) / 2 };
    if (step === "hands") return { x: i / (round.length - 1), y: 0.5 };
    return { x: 0.5 + (i - (round.length - 1) / 2) * APART[step], y: 0.5 };
  });
}
