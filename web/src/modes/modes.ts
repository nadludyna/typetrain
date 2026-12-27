// The table of the modes with rounds. What the shared parts (the typing screen, the stats) show for a mode comes from its
// entry here, so they never ask which mode it is. A new mode is a new entry.

import type { Component } from "svelte";
import { app, type Mode } from "../core/state.svelte";
import type { Space } from "../typing/boardState.svelte";
import { type Caps, learnCaps, practiceCaps } from "../typing/caps";
import { type About, learnLetter, nextPairs, practiceLetter, type SlowPair } from "./about";
import InWork from "./InWork.svelte";
import { learnBar, learnCount, learnSource, learnTarget } from "./learn";
import { measured, ownedCount, practiceSource, speedGoal } from "./practice";
import RoundSettings from "./RoundSettings.svelte";
import type { MeasureKind, News, RoundResult } from "./result";
import { roundNews, settingsBar } from "./roundSettings";
import type { Source } from "./source";

/** The settings of a round, which the space bar opens before the first key of one. */
export interface Settings {
  /** the space bar that opens them, with those in use; null while the stats are not here */
  bar: (open: () => void) => Space | null;
  /** takes the board and the keys while it is on the page */
  layer: Component<{ close: () => void }>;
}

interface ModeView {
  /** where the text of a round comes from */
  source: () => Source;
  /** the choices the source depends on: a changed one makes a new source and a new round */
  choices: () => unknown[];

  /** what the keys show; `landed` is the round just finished, `explained` and `started` as in typing/caps.ts */
  caps: (landed: RoundResult | null, explained: boolean, started?: boolean) => Caps;
  /** what is known about a letter, for the screens that explain the key pointed at */
  about: (char: string, landed?: RoundResult | null) => About | null;
  /** the letter whose slips are on the keys while none is pointed at */
  work?: () => About | null;
  /** the slow pairs that the next round brings more of, on the keys while no letter is pointed at */
  pairs?: (landed: RoundResult | null) => SlowPair[];
  /** whether the key to press is lit and the letter to type has its colour: always in Learn, a setting in Practice */
  guide: () => boolean;

  settings?: Settings;
  /** what the last round changed, beside its numbers */
  news?: (landed: RoundResult | null) => News | null;
  /** what the space bar says before the first key of a round, in a mode without settings */
  note?: () => Space | null;
  /** the state of the mode in a few words, where the board is hidden or too small to read the keys */
  brief?: Component;

  /** the numbers of a round, the main one first: that one is the large number and the line of the stats */
  numbers: [MeasureKind, MeasureKind, ...MeasureKind[]];
  /** the value the main number is to reach */
  goal: () => number | undefined;
  /** the first rounds, which set the goal, while they are not all typed */
  measured?: () => { n: number; of: number } | null;
  /** the scale of the line: its unit and, where the measure has one, its top */
  scale: { step: number; most?: number };
  /** letters open in this mode: each stands over the line at the round it opened in */
  opens?: boolean;
  /** the space bar in the stats: the count of the whole mode */
  count: () => { fill: number; cars?: number; label: string; tip?: string } | undefined;
}

export const MODES: Record<Mode, ModeView> = {
  learn: {
    source: learnSource,
    choices: () => [app.learnPick, app.replaced.learn],
    caps: learnCaps,
    about: learnLetter,
    work: () => learnLetter(learnTarget()?.letter.char ?? ""),
    guide: () => true,
    note: learnBar,
    brief: InWork,
    numbers: ["accuracy", "speed"],
    goal: () => app.learn?.mastery,
    scale: { step: 5, most: 100 },
    opens: true,
    count: learnCount,
  },
  practice: {
    source: practiceSource,
    choices: () => [app.kind, app.level, app.difficulty, app.sprint, app.words, app.replaced.practice],
    caps: practiceCaps,
    about: practiceLetter,
    pairs: nextPairs,
    guide: () => app.light && app.keyboard.practice, // with the keyboard hidden the letter gives no finger away
    settings: { bar: settingsBar, layer: RoundSettings },
    news: roundNews,
    numbers: ["speed", "accuracy", "steadiness"],
    goal: speedGoal,
    measured,
    scale: { step: 10 },
    count: ownedCount,
  },
};
