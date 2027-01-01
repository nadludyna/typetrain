// The steps of Basics: which keys each one asks for, and where they stand in its picture. A step is a few rounds, and no
// two rounds of it are the same. The drawing is in screens/basics/, the play in screens/Basics.svelte.

import { type Found, foundFrom } from "./drill";
import { type Rand, shuffled } from "./letters";

/** Step is one exercise: every finger finds its key at home; one finger up, down and back home, over all the letters;
 * single letters, found without help (core/drill.ts). */
export type Step = "hands" | "ladder" | "keys";

export const STEPS: readonly Step[] = ["hands", "ladder", "keys"];

/** READY is the pace from which the typist is sent on to Learn, in keys a minute: a second for a key, searching and mistakes
 * included. It is a choice, not a measurement: slow enough to reach in a few laps, too fast for hunting on the keyboard. */
export const READY = 60;
/** ready: a lap has reached it. It is never taken back. */
export const ready = (laps: readonly number[]) => laps.some((pace) => pace >= READY);

/** lapped adds a lap to those before it; only the last ones are kept. */
export const lapped = (laps: readonly number[], lap: Lap) => [...laps, paceOf(lap)].slice(-99);

const SLOWEST_MS = 5000; // a key that took longer was a pause

/** Lap is the time of the keys typed in a lap so far: every one but the first of a round, which is read first. */
export interface Lap {
  ms: number;
  keys: number;
}
export const timed = ({ ms, keys }: Lap, took: number): Lap => ({
  ms: ms + Math.min(took, SLOWEST_MS),
  keys: keys + 1,
});
/** paceOf is the keys a minute of a lap. */
export const paceOf = ({ ms, keys }: Lap) => (ms > 0 ? Math.round((60_000 * keys) / ms) : 0);

/** Place is what Basics can show: a step, or the end of a lap with the way on. */
export type Place = Step | "end";

// The keys under the fingers from pinky to pinky, with the thumbs in the middle. The right pinky has P in every row: the
// keys beside L and M are signs, and nothing here teaches them
const HOME = "asdf jklp";
const THUMBS = 4; // their place in a row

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
  /** the steps of this lap typed through to the end */
  done: Step[];
  /** the letters found in Keys */
  found: Found;
  /** the pace of every lap so far, the first one first: a lap is all the steps */
  laps: number[];
  /** the one that goes on */
  lap: Lap;
}

const number = (n: unknown) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? n : 0);

/** progressOf reads what the browser kept. A value that Basics cannot have, or one kept by an older page, which numbered
 * the steps, starts from the beginning. At a step that only an older page had ("games", "wave", "words"), or at its
 * end, which had no laps, it is the first step not done. A step that had more rounds then starts from its first. */
export function progressOf(kept: unknown): Progress {
  const has = new Map<string, unknown>(typeof kept === "object" && kept ? Object.entries(kept) : []);
  const { step, round, done } = Object.fromEntries(has);
  const found = foundFrom(has.get("found"));
  const laps = Array.isArray(has.get("laps")) ? Array.from(Object(has.get("laps")), number).filter(Boolean) : [];
  const run = new Map<string, unknown>(Object.entries(Object(has.get("lap"))));
  const lap = { ms: number(run.get("ms")), keys: number(run.get("keys")) };
  if (step === "end" && laps.length) return { step, round: 0, done: [...STEPS], found, laps, lap };
  const steps = STEPS.filter((id) => Array.isArray(done) && done.includes(id));
  if (step === "end" || step === "games" || step === "wave" || step === "words") {
    const next = STEPS.find((s) => !steps.includes(s));
    return { step: next ?? "hands", round: 0, done: next ? steps : [], found, laps, lap };
  }
  const id = STEPS.find((s) => s === step);
  if (!id || !Number.isInteger(round) || Number(round) < 0)
    return { step: "hands", round: 0, done: [], found: {}, laps, lap };
  const many = rounds(id, laps.length).length;
  return { step: id, round: Number(round) < many ? Number(round) : 0, done: steps, found, laps, lap };
}

const PAIRS = [3, 2, 1, 0]; // the fingers of a hand, from the index out
/** apart goes from the index fingers out to the pinkies, a finger of the left hand and then the same of the right. */
const apart = (row: string) => PAIRS.map((i) => `${row[i]}${row[2 * THUMBS - i]}`).join("");

/** rounds makes the rounds of a step: each is the keys to press, in order. The first lap shows everything; a later one,
 * with `laps` before it, is short, so it is easily typed once more. The rounds of Keys are made one by one, as the typist goes
 * (core/drill.ts). rand is Math.random but for tests. */
export function rounds(step: Step, laps = 0, rand: Rand = Math.random): string[] {
  const mixed = shuffled(HOME, rand).join("");
  switch (step) {
    case "hands":
      return laps ? [mixed] : [apart(HOME), HOME, mixed];
    case "ladder":
      return laps ? shuffled(LADDERS, rand).slice(0, 3) : [...LADDERS];
    case "keys":
      return [];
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
