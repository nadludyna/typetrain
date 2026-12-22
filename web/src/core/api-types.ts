// Written by go run ./tools/apitypes from the Go types: do not edit.

export interface Checkin {
  unlocked: number;
}

export interface Confusion {
  want: string;
  typed: string;
  n: number;
}

export interface Difficulty {
  name: string;
  mistakes: number;
}

export interface File {
  progress: Progress;
  rounds: Round[];
}

export interface Finger {
  finger: string;
  presses: number;
  mistakes: number;
  rate: number;
  ms: number;
  weak: boolean;
}

export interface History {
  last?: LastRound | null;
  rounds: Round[];
  count: number;
  best: number;
  today: number;
  since: number;
}

export interface Imported {
  rounds: number;
}

export interface Key {
  char: string;
  label?: string;
  finger: string;
  home?: boolean;
  width?: number;
  alt?: string;
  modifier?: boolean;
}

export interface KeyStat {
  count: number;
  mistakes: number;
  errEma: number;
  timeEma: number;
  timedCount: number;
  held?: boolean;
  hits?: string;
  slipped?: boolean;
  before?: number;
}

export interface LastRound {
  id?: string;
  mode: string;
  kind?: string;
  difficulty?: string;
  struck?: boolean;
  level?: number;
  lap?: number;
  length: string;
  wpm: number;
  accuracy: number;
  chars: number;
  consistency?: number | null;
  unlocked?: number;
  finishedAt: string;
  keys?: Sample[];
  words: Word[];
}

export interface Layout {
  id: string;
  name: string;
  fingers: Record<string, LayoutFinger>;
  rows: Key[][];
  offsets: number[];
}

export interface LayoutFinger {
  name: string;
  color: string;
  light: string;
}

export interface LearnResult {
  unlocked: number;
  newLetter: string;
  consistency: number | null;
  skilled: boolean;
}

export interface LearnStats {
  letters: Letter[];
  unlocked: number;
  start: number;
  focus: string;
  mastery: number;
  ringFrom: number;
  accWindow: number;
  accPrior: number;
  history: History;
  confusions: Confusion[];
  tired: boolean;
  days: number;
  finished: number;
  restarts: number;
}

export interface Letter {
  char: string;
  count: number;
  level: number;
  avgMs: number;
  mastered: boolean;
  open: boolean;
}

export interface Move {
  pair: string;
  was: number;
  now: number;
  count: number;
}

export interface OK {
  ok: boolean;
}

export interface Pair {
  pair: string;
  cost: number;
  count: number;
}

export interface Portion {
  words: string[];
  focus: string;
  unlocked: string[];
  why?: string[];
}

export interface PortionRequest {
  round: string;
  index: number;
  ack: number;
  start: boolean;
  last: boolean;
  recent: string[];
  retry: string[];
  kind: string;
  level: number;
  focus: string;
}

export interface Portions {
  portions: Portion[];
  round: number;
}

export interface PracticeResult {
  newGoal: number;
  toLearn: boolean;
  consistency: number | null;
  pairs: Move[];
  next: string[];
}

export interface PracticeStats {
  letters: Letter[];
  goal: number;
  calibrate: number;
  step: number;
  lastStep: number;
  goals: number[];
  wordLevels: number[];
  standing: Standing;
  pairs: Pair[];
  owned: number[];
  difficulties: Difficulty[];
  sprints: number[];
  history: History;
  profile: Profile;
  tired: boolean;
}

export interface Profile {
  presses: number;
  rate: number;
  fingers: Finger[];
  weak: string;
  letters: string[];
}

export interface Progress {
  letters: Record<string, KeyStat>;
  unlocked: number;
  lap: number;
  mastery: number;
  finished: number;
  restarts: number;
}

export interface Result {
  id: string;
  keys: Sample[];
  wpm: number;
  accuracy: number;
  chars: number;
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
  lap?: number;
  length: string;
  wpm: number;
  accuracy: number;
  chars: number;
  consistency?: number | null;
  unlocked?: number;
  finishedAt: string;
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
  passes: number;
  fails: number;
  moved: number;
  passAccuracy: number;
  passesUp: number;
  failsDown: number;
}

export interface Step {
  step: number;
  goal: number;
}

export interface Word {
  word: string;
  wpm: number;
  accuracy: number;
}
