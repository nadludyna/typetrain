// The table of the modes with rounds. What the typing screen shows for a mode comes from its entry here, so it never asks
// which mode it is. A new mode is a new entry.

import type { Component } from "svelte";
import { app, type Mode } from "../core/state.svelte";
import type { Space } from "../typing/boardState.svelte";
import { type Caps, learnCaps, practiceCaps } from "../typing/caps";
import Level from "./Level.svelte";
import { learnSource, streakBar } from "./learn";
import Pace from "./Pace.svelte";
import { practiceSource } from "./practice";
import RoundSettings from "./RoundSettings.svelte";
import type { LineProps, News, RoundResult } from "./result";
import { roundNews, settingsBar } from "./roundSettings";
import type { Source } from "./source";

/** The settings of a round, which the space bar opens before the first key of one. */
export interface Settings {
  /** the space bar that opens them, with those in use; null while the stats are not here */
  bar: (open: () => void) => Space | null;
  /** takes the board and the keys while it is on the page */
  layer: Component<{ close: () => void }>;
}

export interface ModeView {
  /** where the text of a round comes from */
  source: () => Source;
  /** the choices the source depends on: a changed one makes a new source and a new round */
  choices: () => unknown[];
  /** the line under the text */
  line: Component<LineProps>;
  /** what the keys show; `landed` is the round just finished, `started`: a round is being typed */
  caps: (landed: RoundResult | null, started: boolean) => Caps;
  settings?: Settings;
  /** what the last round changed, on the line under the text */
  news?: (landed: RoundResult | null) => News | null;
  /** what the space bar says while the user types; the count of the round by default. Before the first key it is blank */
  bar?: () => Space;
}

export const MODES: Record<Mode, ModeView> = {
  learn: {
    source: learnSource,
    choices: () => [app.learnPick, app.replaced.learn],
    line: Level,
    caps: learnCaps,
    bar: streakBar,
  },
  practice: {
    source: practiceSource,
    choices: () => [app.kind, app.level, app.sprint, app.words, app.replaced.practice],
    line: Pace,
    caps: practiceCaps,
    settings: { bar: settingsBar, layer: RoundSettings },
    news: roundNews,
  },
};
