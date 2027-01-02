// Written by go run ./tools/apitypes from the Go types: do not edit.

export interface Checkin {
  unlocked: number;
}

export interface Day {
  date: string;
  minutes: number;
  wpm: number;
  accuracy: number;
  letters: string[];
  level: number;
}

export interface History {
  rounds: Round[];
  count: number;
}

export interface Key {
  char: string;
  finger: string;
  home?: boolean;
}

export interface Layout {
  fingers: Record<string, LayoutFinger>;
  rows: Key[][];
  offsets: number[];
}

export interface LayoutFinger {
  name: string;
  color: string;
}

export interface LearnResult {
  unlocked: number;
  newLetter: string;
  finished: boolean;
}

export interface LearnStats {
  letters: Letter[];
  unlocked: number;
  focus: string;
  gain: number;
  half: number;
  check: number;
  words: number;
  need: number;
  history: History;
}

export interface Letter {
  char: string;
  count: number;
  level: number;
  open: boolean;
  done: boolean;
}

export interface Overview {
  learn: Day[];
  practice: Day[];
}

export interface Pair {
  pair: string;
  cost: number;
  misses?: boolean;
}

export interface PortionRequest {
  start: boolean;
  recent: string[];
  kind: string;
  level: number;
  with: string;
}

export interface Portions {
  words: string[][];
  focus: string;
  pairs: Pair[];
}

export interface PracticeResult {
  newGoal: number;
}

export interface PracticeStats {
  letters: Letter[];
  goal: number;
  step: number;
  wordLevels: number[];
  standing: Standing;
  history: History;
}

export interface Result {
  id: string;
  keys: Sample[];
  wpm: number;
  accuracy: number;
  perSecond: number[];
  length: string;
  kind: string;
  difficulty: string;
  struck: boolean;
  level: number;
}

export interface Round {
  id?: string;
  mode: string;
  kind?: string;
  difficulty?: string;
  struck?: boolean;
  level?: number;
  fill?: number;
  lap?: number;
  length: string;
  wpm: number;
  accuracy: number;
  chars: number;
  consistency?: number | null;
  unlocked?: number;
  finishedAt: string;
  learnt?: string;
  keys?: Sample[];
}

export interface Sample {
  char: string;
  errors: number;
  ms: number;
  typed?: string;
  skipped?: string;
}

export interface Standing {
  level: number;
  fill: number;
  gain: number;
}
