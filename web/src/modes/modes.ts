// The table of the modes with rounds. What the typing screen shows for a mode comes from its entry here, so it never asks
// which mode it is. A new mode is a new entry.

import type { Component } from "svelte";
import { app, type Mode } from "../core/state.svelte";
import { type Caps, checkCaps, learnCaps, practiceCaps } from "../typing/caps";
import Level from "./Level.svelte";
import { learnNews, learnSource } from "./learn";
import { marks } from "./marks.svelte";
import Pace from "./Pace.svelte";
import Path from "./Path.svelte";
import { practiceSource, roundNews } from "./practice";
import type { LineProps, News, RoundResult } from "./result";
import type { Source } from "./source";
import Tempo from "./Tempo.svelte";

export interface ModeView {
  /** where the text of a round comes from */
  source: () => Source;
  /** the choices the source depends on: a changed one makes a new source and a new round */
  choices: () => unknown[];
  /** the row over the text: where the typist is. It stays while cards come and go */
  top: Component<{
    /** the letter just opened, "" for none, null once there is none left to learn */ fresh:
      | string
      | null /** the card says that a level is passed */;
    passed: boolean;
  }>;
  /** the line under the text: how the round goes */
  line: Component<LineProps>;
  /** what the keys show */
  caps: () => Caps;
  /** the board has no fingers' colours */
  plain?: boolean;
  /** the fingertips lie on the keys, and a key of the board hides them */
  hands?: boolean;
  /** what the last round changed, on the line under the text */
  news?: (landed: RoundResult | null) => News | null;
}

export const MODES: Record<Mode, ModeView> = {
  learn: {
    source: learnSource,
    choices: () => [app.replaced.learn],
    top: Path,
    line: Tempo,
    caps: () => (marks.aim?.check ? checkCaps(marks.hints) : learnCaps()),
    hands: true,
    news: learnNews,
  },
  practice: {
    source: practiceSource,
    choices: () => [app.replaced.practice],
    top: Level,
    line: Pace,
    caps: practiceCaps,
    plain: true,
    news: roundNews,
  },
};
