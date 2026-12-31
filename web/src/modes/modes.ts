// The table of the modes with rounds. What the typing screen shows for a mode comes from its entry here, so it never asks
// which mode it is. A new mode is a new entry.

import type { Component } from "svelte";
import { app, type Mode } from "../core/state.svelte";
import { type Caps, learnCaps, practiceCaps } from "../typing/caps";
import Level from "./Level.svelte";
import { learnSource } from "./learn";
import { marks } from "./marks.svelte";
import Pace from "./Pace.svelte";
import Path from "./Path.svelte";
import { practiceSource } from "./practice";
import type { LineProps } from "./result";
import type { Source } from "./source";
import Way from "./Way.svelte";

export interface ModeView {
  /** where the text of a round comes from */
  source: () => Source;
  /** the choices the source depends on: a changed one makes a new source and a new round */
  choices: () => unknown[];
  /** the row over the text: where the typist is. It stays while cards come and go */
  top: Component<{
    /** the card says that no letter is left to learn */
    finished: boolean;
  }>;
  /** the line under the text: how the round goes */
  line: Component<LineProps>;
  /** what the keys show */
  caps: () => Caps;
  /** the board has no fingers' colours */
  plain?: boolean;
  /** the fingertips lie on the keys */
  hands?: boolean;
  /** true always guides, false never guides, otherwise help after a pause or miss. */
  guide?: () => boolean;
}

export const MODES: Record<Mode, ModeView> = {
  learn: {
    source: learnSource,
    choices: () => [app.replaced.learn],
    top: Path,
    line: Way,
    caps: () => learnCaps(marks.aim?.step === "memory" || marks.aim?.step === "check" ? marks.aim.letter : ""),
    hands: true,
    guide: () => app.hints,
  },
  practice: {
    source: practiceSource,
    choices: () => [app.replaced.practice],
    top: Level,
    line: Pace,
    caps: practiceCaps,
    plain: true,
  },
};
