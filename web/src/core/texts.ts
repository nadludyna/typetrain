// Every text the page shows. They stand in a flat table (texts/en.ts). Here they get the shape the page reads: plain
// texts, and functions for texts with something filled in.

import { en, type Key } from "./texts/en";

const up = (s: string) => s.toUpperCase();

/** s is a text with its gaps filled. */
const s = (key: Key, fill: Record<string, string | number> = {}) =>
  en[key].replace(/\{(\w+)\}/g, (gap, name: string) => String(fill[name] ?? gap));

const digits = new Intl.NumberFormat("en", { useGrouping: "min2" });
const written = (n: number) => digits.format(n);
// a finger's name by its code (lp … rp, th)
const fingers: Record<string, string> = {
  lp: s("fingers.lp"),
  lr: s("fingers.lr"),
  lm: s("fingers.lm"),
  li: s("fingers.li"),
  ri: s("fingers.ri"),
  rm: s("fingers.rm"),
  rr: s("fingers.rr"),
  rp: s("fingers.rp"),
  th: s("fingers.th"),
};

export const T = {
  phone: s("phone"),
  phoneKey: s("phone.key"),
  nav: {
    basics: s("nav.basics"),
    learn: s("nav.learn"),
    practice: s("nav.practice"),
    toLight: s("nav.toLight"),
    toDark: s("nav.toDark"),
  },
  page: {
    keyboard: s("page.keyboard"),
    modes: s("page.modes"),
    steps: s("page.steps"),
    github: s("page.github"),
    loading: s("page.loading"),
  },
  /** what each mode is, in a few words */
  what: {
    basics: s("checkin.toBasics"),
    learn: s("checkin.toLearn"),
    practice: s("checkin.toPractice"),
  },
  live: {
    wpm: s("live.wpm"),
    /** after the number of words of a round, 30 */ words: s("live.words"),
  },
  level: {
    at: (n: number) => s("level.at", { n }),
    /** what a level is */
    words: (n: number) => s("level.words", { n: written(n) }),
    done: (n: number) => s("level.done", { n }),
    go: (n: number) => s("level.go", { n }),
  },
  /** name: what a screen reader calls a part of the page that has no words of its own */
  name: {
    text: s("name.text"),
    line: s("name.line"),
    space: s("name.space"),
  },
  letter: {
    /** the round of the letter: two with its key, then the check */
    round: (n: number) => s("letter.round", { n }),
    openOf: (n: number, all: number) => s("letter.openOf", { n, all }),
  },
  /** the letter a round of Learn is about */
  aim: {
    repeat: s("aim.repeat"),
    done: (l: string) => s("aim.done", { L: up(l) }),
    next: (l: string) => s("aim.next", { L: up(l) }),
    by: (l: string, finger: string) =>
      s(finger.endsWith("p") ? "aim.byPinky" : "aim.by", { L: up(l), finger: fingers[finger] ?? "" }),
  },
  checkin: {
    title: s("checkin.title"),
    no: s("checkin.no"),
    little: s("checkin.little"),
    yes: s("checkin.yes"),
  },
  finish: {
    title: (n: number) => s("finish.title", { n }),
    start: s("finish.start"),
    stay: s("finish.stay"),
  },
  result: {
    /** over the words that had one */
    mistakes: s("result.mistakes"),
    clean: s("result.clean"),
    next: s("result.next"),
    accuracy: s("result.accuracy"),
    speed: s("result.speed"),
  },
  data: {
    resetButton: s("data.resetButton"),
    forGood: s("data.forGood"),
    reset: { learn: s("data.reset.learn"), practice: s("data.reset.practice"), all: s("data.reset.all") },
    erases: { learn: s("data.erases.learn"), practice: s("data.erases.practice"), all: s("data.erases.all") },
    erased: { learn: s("data.erased.learn"), practice: s("data.erased.practice"), all: s("data.erased.all") },
    cancel: s("data.cancel"),
  },
  basics: {
    thumb: s("basics.thumb"),
    name: {
      hands: s("basics.name.hands"),
      ladder: s("basics.name.ladder"),
    },
    how: {
      hands: s("basics.how.hands"),
      ladder: s("basics.how.ladder"),
    },
    passed: s("basics.passed"),
    end: {
      title: s("basics.end.title"),
      go: s("basics.end.go"),
      /** a step to do once more */
      again: (step: string) => s("basics.end.again", { step }),
    },
  },
  warn: { caps: s("warn.caps") },
  pause: { words: s("pause.words") },
  save: {
    failed: s("save.failed"),
    refused: s("save.refused"),
    done: s("save.done"),
    saving: s("save.saving"),
    notKept: s("save.notKept"),
  },
  server: s("server"),
  session: { new: s("session.new") },
  fingers,
};
