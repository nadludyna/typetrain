// The table of the modes with rounds. What the typing screen shows for a mode comes from its entry here, so it never asks
// which mode it is. A new mode is a new entry.

import type { Component } from "svelte";
import { LETTERS } from "../core/basics";
import { app, type Mode } from "../core/state.svelte";
import { type Caps, fullCaps, learnCaps } from "../typing/caps";
import Letter from "./Letter.svelte";
import Level from "./Level.svelte";
import { learnSource } from "./learn";
import { marks } from "./marks.svelte";
import Pace from "./Pace.svelte";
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
  /** the key of every letter is lit, not only of one that the typist stands still before or has just missed */
  guided?: () => boolean;
}

export const MODES: Record<Mode, ModeView> = {
  learn: {
    source: learnSource,
    choices: () => [app.replaced.learn],
    top: Letter,
    line: Way,
    caps: () => learnCaps(marks.aim?.step === "memory" ? marks.aim.letter : ""),
    guided: () => marks.aim?.step === "new",
  },
  practice: {
    source: practiceSource,
    choices: () => [app.replaced.practice],
    top: Level,
    line: Pace,
    caps: () => fullCaps(LETTERS),
  },
};
