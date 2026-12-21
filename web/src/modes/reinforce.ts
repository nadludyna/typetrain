// Reinforce: speed. Real words of a word level; the speed goal grows in
// steps, and the word level follows the rounds.

import { get, post } from "../core/api";
import type { ReinforceResult, ReinforceStats, Step } from "../core/api-types";
import { app, keep } from "../core/state.svelte";
import { T } from "../core/texts.svelte";
import { toast } from "../ui/messages.svelte";
import { LetterStream, ROUND_WORDS } from "./letters";
import { type Change, measures } from "./result";
import { lengthOf, type Source } from "./source";

const SPRINT = 15; // a sprint's seconds until the server says which it offers

/** setSprint: how many seconds a sprint is from now on */
function setSprint(n: number) {
  app.sprint = n;
  keep("sprint", n);
}

export async function refreshReinforce() {
  app.reinforce = await get<ReinforceStats>("/api/reinforce/stats");
}

export function setLevel(level: number) {
  app.level = level;
  keep("level", level);
}

/** setStep is the speed goal picked by hand: the server keeps the step, and the stats follow. */
export function setStep(step: number) {
  post<Step>("/api/reinforce/step", { step })
    .then(refreshReinforce)
    .catch(() => toast(T.server));
}

/** toNext is how far the rounds at the goal have come toward the next word level, and that said in words; null at the
 * top one. The standing counts the last run of rounds at one level: it is this level's only while that is the one
 * picked. */
export function toNext(): { passes: number; up: number; said: string } | null {
  const s = app.reinforce;
  const words = s?.wordLevels[app.level];
  if (!s || !words) return null;
  const passes = s.standing.level === app.level ? s.standing.passes : 0;
  const up = s.standing.passesUp;
  return { passes, up, said: T.toNext(Math.max(0, up - passes), T.words(words)) };
}

export function reinforceSource(): Source {
  const kind = app.kind.reinforce;
  const level = app.level;
  const difficulty = app.difficulty;
  // read when asked: the limits come with the stats, which may arrive after the round's first words
  const limit = () => app.reinforce?.difficulties.find((d) => d.name === difficulty)?.mistakes ?? 0;
  const picked = app.sprint;
  // read when asked, as the limits are: the seconds picked, while the server offers them, else its first
  const sprints = () => app.reinforce?.sprints ?? [];
  const length = () => {
    if (kind !== "sprint") return "words-30";
    return `time-${sprints().includes(picked) ? picked : (sprints()[0] ?? SPRINT)}`;
  };
  const stream = new LetterStream("reinforce", kind, level);
  return {
    mode: "reinforce",
    holds: true,
    get maxMistakes() {
      return limit();
    },
    length: () => lengthOf(length()),
    get seconds() {
      return kind === "sprint" && sprints().length > 1 ? { options: sprints(), pick: setSprint } : undefined;
    },
    start: () => stream.start(),
    next: (k, r) => (kind === "sprint" ? stream.next(k, r, Number.MAX_SAFE_INTEGER) : stream.next(k, r, ROUND_WORDS)),
    async finish(r) {
      const goal = app.reinforce?.goal ?? 0;
      const struck = limit() > 0 && r.mistakes >= limit();
      const res = await stream.send<ReinforceResult>(r, length(), { difficulty, struck });
      // the round is saved: stats that do not come say so, not that the round is lost
      await refreshReinforce().catch(() => toast(T.server));
      const s = app.reinforce;
      const changes: Change[] = [];
      // the first rounds measure where the typist is, and then set the goal there: until they are through, the old
      // goal is no bar to reach
      const of = s?.calibrate ?? 0;
      const n = s?.history.count ?? 0;
      const measuring = of > 0 && n <= of;
      if (struck) changes.push({ kind: "struck" });
      else if (difficulty) changes.push({ kind: "passed", difficulty });
      if (res.newGoal) changes.push({ kind: "goal", from: goal, to: res.newGoal });
      const moved = struck ? null : followLevel(level, kind);
      if (moved) changes.push(moved);
      // after what the round itself did, which the line over the next round says first
      if (measuring) changes.push({ kind: "measuring", n, of });
      const values = { speed: r.wpm(), accuracy: r.accuracy(), steadiness: res.consistency };
      return {
        show: "strip",
        result: {
          measures: measures(
            ["speed", "accuracy", "steadiness"],
            values,
            s?.history.rounds ?? [],
            measuring ? undefined : goal,
          ),
          changes,
          tired: s?.tired ?? false,
          words: r.wordSpeeds(),
          pairs: res.pairs,
          next: res.next,
        },
        // first rounds that came hard: Learn may suit the typist better, said once, as the server says it once
        next: res.toLearn ? { show: "toLearn" } : null,
      };
    },
  };
}

// The word level follows its rounds, but only right after a usual round at
// the level in use, so a level picked by hand stays until rounds move it.
function followLevel(level: number, kind: string): Change | null {
  const s = app.reinforce;
  if (!s || kind || !s.standing.moved || level !== app.level || s.standing.level === level) return null;
  const words = s.wordLevels[s.standing.level - 1];
  if (!words) return null;
  setLevel(s.standing.level);
  return { kind: "level", up: s.standing.moved > 0, words };
}
