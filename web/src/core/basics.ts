// The lines of Basics. Each step has a fixed first line; the lines after it are made from the same keys in a random
// order, so they are typed by looking at the text and not from memory.

/** The first line of each step: find home, rest every finger, keep a rhythm, reach up, first words. */
export const FIRST = [
  "fj",
  "asdf jkl;",
  "fjf jfj dkd kdk sls lsl",
  "ded kik frf juj",
  "sad lad fed led all fall sale deal",
];

export const STEPS = FIRST.length;

/** The keys open in each step. A step keeps the keys of the steps before it, and they stay the same for all its lines,
 * so the board changes only when a new step brings new keys. */
export const OPEN = ["fj", "asdfjkl;", "asdfjkl;", "asdfjkl;eruiwo", "asdfjkl;eruiwo"];

const HOME = ["asdf", "jkl;"]; // each hand's home keys, pinky to index
const MIRROR = ["fj", "dk", "sl", "a;"]; // the same finger of each hand
const LANES = ["de", "ki", "fr", "ju", "sw", "lo"]; // a home key and the one above it
// words from the home row and the reach up: a s d f j k l e i r u
const WORDS = (
  "sad lad fed led all fall sale deal sea seal seed feed read lead dear fear rise ride side said " +
  "slide fire far jar lake like sure rule fuel user ask desk kid lid aid raid real idea jail file " +
  "life safe seek deer ear are use red air fair dark fake rake keel"
).split(" ");

const LINE_WORDS = 7; // words in a line of the last step

/** WIDEST is the most letters a line of each step can have: the page sets the line's size by it, so every line of a
 * step is drawn at one size and fits the frame. */
export const WIDEST = FIRST.map((first, step) => {
  const longest = WORDS.map((w) => w.length).sort((a, b) => b - a);
  const made = [
    4 * 3 + 3, // four groups of up to three
    4 * 4 + 3, // four runs of up to four
    3 * 2 * 3 + 5, // three pairs of fingers, each both ways
    4 * 3 + 3, // four lanes
    longest.slice(0, LINE_WORDS).reduce((sum, n) => sum + n, LINE_WORDS - 1),
  ];
  return Math.max(first.length, made[step] ?? 0);
});

/** REPS is the lines in a step. */
export const REPS = 5;

/** Progress is how far Basics has come. The browser keeps it, so a look at another mode does not lose it. */
export interface Progress {
  /** the open step, 0 to STEPS-1, or STEPS once the last one is behind and Learn is not opened yet */
  step: number;
  /** its lines typed through */
  reps: number;
  /** the steps typed through to the end */
  done: number[];
}

/** progressOf reads what the browser kept: a value that Basics cannot have starts from the beginning. */
export function progressOf(kept: unknown): Progress {
  const has = new Map<string, unknown>(typeof kept === "object" && kept ? Object.entries(kept) : []);
  const upTo = (n: unknown, end: number) => (Number.isInteger(n) && Number(n) >= 0 && Number(n) < end ? Number(n) : 0);
  const step = upTo(has.get("step"), STEPS + 1);
  const done = has.get("done");
  return {
    step,
    reps: step === has.get("step") ? upTo(has.get("reps"), REPS) : 0,
    done: FIRST.flatMap((_, i) => (Array.isArray(done) && done.includes(i) ? [i] : [])),
  };
}

type Rand = () => number;

const pick = <T>(xs: readonly T[], rand: Rand): T => xs[Math.floor(rand() * xs.length) % xs.length] as T;

/** shuffled gives the items in a random order. */
function shuffled<T>(xs: readonly T[], rand: Rand): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1)) % (i + 1);
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/** line makes a fresh line for a step (0 to STEPS-1); rand is Math.random but for tests. */
export function line(step: number, rand: Rand = Math.random): string {
  switch (step) {
    case 0: {
      // F and J in short groups, both in every line
      const groups = Array.from({ length: 4 }, () =>
        Array.from({ length: 2 + Math.floor(rand() * 2) }, () => pick(["f", "j"], rand)).join(""),
      );
      groups[0] = "fj";
      return shuffled(groups, rand).join(" ");
    }
    case 1: {
      // a run along one hand's home keys, either way, then one along the other
      const run = (keys: string) => {
        const k = rand() < 0.5 ? keys : [...keys].reverse().join("");
        const n = 3 + Math.floor(rand() * 2);
        const from = Math.floor(rand() * (keys.length - n + 1));
        return k.slice(from, from + n);
      };
      return shuffled([run(HOME[0] ?? ""), run(HOME[1] ?? ""), run(HOME[0] ?? ""), run(HOME[1] ?? "")], rand).join(" ");
    }
    case 2:
      // the same finger of each hand in turn: fjf jfj
      return shuffled(MIRROR, rand)
        .slice(0, 3)
        .flatMap(([a = "", b = ""]) => [a + b + a, b + a + b])
        .join(" ");
    case 3:
      // up the lane and straight back: ded
      return shuffled(LANES, rand)
        .slice(0, 4)
        .map(([home = "", up = ""]) => home + up + home)
        .join(" ");
    default:
      return shuffled(WORDS, rand).slice(0, LINE_WORDS).join(" ");
  }
}
