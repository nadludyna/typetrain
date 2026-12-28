// Every text the page shows, in each language of the site. Each language is a
// flat table in texts/. Here the texts get the shape the page reads: plain
// texts, and functions for texts with something filled in or with forms for
// numbers (chosen by the language's own rules). T is reactive: a new language
// redraws only the words.

import { kept } from "./stored";
import { en, type Key, type Table } from "./texts/en";
import { pl } from "./texts/pl";
import { ru } from "./texts/ru";

export const LANGS = ["en", "pl", "ru"] as const;
export type Lang = (typeof LANGS)[number];

const tables: Record<Lang, Table> = { en, pl, ru };

const up = (s: string) => s.toUpperCase();
/** sentence starts a text with a capital. */
const sentence = (s: string) => up(s.slice(0, 1)) + s.slice(1);

/** bound keeps a dash off the start of a line and, in Polish and Russian, a word of one or two letters off its end. */
const bound = (text: string, lang: Lang) =>
  text
    .split(" ")
    .reduce(
      (line, word) =>
        line + (word === "—" || (lang !== "en" && /(^|\s)\p{L}{1,2}$/u.test(line)) ? "\u00a0" : " ") + word,
    );

/** words reads a language's texts: s(key, fill, count) is the text with its gaps filled, in the form for count. */
function words(lang: Lang) {
  const rules = new Intl.PluralRules(lang);
  const order = lang === "en" ? ["one", "other"] : ["one", "few", "many"];
  return (key: Key, fill: Record<string, string | number> = {}, count?: number) => {
    const text = tables[lang][key];
    const forms = text.split(" | ");
    const form = count === undefined ? 0 : Math.max(0, order.indexOf(rules.select(count)));
    const filled = (forms[Math.min(form, forms.length - 1)] ?? text).replace(/\{(\w+)\}/g, (m, name: string) =>
      name in fill ? String(fill[name]) : m,
    );
    return bound(filled, lang);
  };
}

function build(lang: Lang) {
  const s = words(lang);
  const digits = new Intl.NumberFormat(lang, { useGrouping: "min2" });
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
  return {
    phone: s("phone"),
    phoneKey: s("phone.key"),
    nav: {
      basics: s("nav.basics"),
      learn: s("nav.learn"),
      practice: s("nav.practice"),
      stats: s("nav.stats"),
      settings: s("nav.settings"),
      toLight: s("nav.toLight"),
      toDark: s("nav.toDark"),
      language: s("nav.language"),
    },
    page: {
      keyboard: s("page.keyboard"),
      modes: s("page.modes"),
      steps: s("page.steps"),
      github: s("page.github"),
      loading: s("page.loading"),
    },
    what: {
      basics: s("what.basics"),
      learn: s("what.learn"),
      practice: s("what.practice"),
      stats: s("what.stats"),
    },
    live: {
      wpm: s("live.wpm"),
      seconds: s("live.seconds"),
      ms: s("live.ms"),
    },
    /** what the line on a key's side is, and what its end is */
    settings: { open: s("settings.open"), done: s("settings.done") },
    round: {
      label: s("round.label"),
      words: (n: number) => s("round.words", { n }, n),
      unit: (n: number) => s("round.unit", {}, n),
      seconds: (n: number) => s("round.seconds", {}, n),
      tip: { words: (p: number) => s("round.tip.words", { p }), sprint: s("round.tip.sprint") },
    },
    mistakes: {
      label: s("mistakes.label"),
      none: s("mistakes.none"),
      allowed: (n: number) => (n ? s("mistakes.allowed", { n }, n) : s("mistakes.zero")),
      tip: {
        none: s("mistakes.tip.none"),
        limit: (n: number) => (n ? s("mistakes.tip.limit", { n }, n) : s("mistakes.tip.zero")),
      },
    },
    light: {
      label: s("light.label"),
      on: s("light.on"),
      off: s("light.off"),
      tip: s("light.tip"),
      tipOff: s("light.tipOff"),
    },
    /** a number of words, short as it is on a key; a sentence has it written out */
    words: (n: number) => (n >= 1000 ? `${written(n / 1000)}k` : `${n}`),
    level: {
      label: s("level.label"),
      top: (n: string) => s("level.top", { n }),
      tip: (n: number) => s("level.tip", { n: written(n) }),
    },
    goal: {
      label: s("goal.label"),
      speed: s("goal.speed"),
      tip: (ms: number) => s("goal.tip", { ms }),
      now: (ms: number, n: number) => s("goal.now", { ms, n }),
      full: (n: number) => s("goal.full", { n }),
      up: s("goal.up"),
      down: s("goal.down"),
    },
    toNext: (left: number, p: number, words: number) => s("toNext", { left, p, words: written(words) }, left),
    keyboard: {
      show: s("keyboard.show"),
      hide: s("keyboard.hide"),
    },
    /** name: what a screen reader calls a part of the page that has no words of its own */
    name: {
      text: s("name.text"),
      /** the way from the text to the buttons, which Tab does not take: it starts a new round */
      controls: s("name.controls"),
      line: s("name.line"),
      space: s("name.space"),
    },
    letter: {
      newTitle: s("letter.newTitle"),
      by: (finger: string) => sentence(s("letter.by", { finger: fingers[finger] ?? "" })),
      start: s("letter.start"),
      openOf: (n: number, all: number) => s("letter.openOf", { n, all }),
      reach: (dir: "up" | "down", home: string) => s("letter.reach", { dir: s(`letter.${dir}`), home: up(home) }),
      /** on the key of the next letter to open */
      ahead: s("letter.ahead"),
      /** a locked letter's turn: 1 for the next one to open */
      opens: (turn: number) => (turn === 1 ? s("letter.next") : s("letter.later", { n: turn - 1 }, turn - 1)),
      accuracy: (p: number) => s("letter.accuracy", { p }),
      mastered: (p: number) => s("letter.mastered", { p }),
      pick: s("letter.pick"),
      unpick: s("letter.unpick"),
      pace: (l: string, ms: number) => s("letter.pace", { L: up(l), ms }),
      untimed: (l: string) => s("letter.untimed", { L: up(l) }),
      absent: (l: string, n: number) => s("letter.absent", { L: up(l), n: written(n) }),
      paceGoal: (g: number, n: number) => s("letter.paceGoal", { g, n }),
      mastery: s("letter.mastery"),
      perPress: s("letter.perPress"),
      time: s("letter.time"),
      presses: (n: number) => s("letter.presses", {}, n),
      instead: (l: string) => s("letter.instead", { L: up(l) }),
      weakPairs: s("letter.weakPairs"),
      mistakes: s("letter.mistakes"),
      missed: (n: number) => s("letter.missed", { n }, n),
      opensAt: (n: string) => s("letter.opensAt", { N: up(n) }),
      /** the letter that opens next, by the one it waits for */
      opensOnce: (l: string) => s("letter.opensOnce", { L: up(l) }),
      /** before the first round: none of the first letters is newer than the others */
      noteFirst: (n: number, m: number) => s("letter.noteFirst", { n, m }, n),
      click: s("letter.click"),
      clickUndo: s("letter.clickUndo"),
      noteTip: (l: string, level: string, m: number, n: string) => s("letter.noteTip", { L: l, level, m, N: n }),
      noteHold: (l: string, level: string, m: number) => s("letter.noteHold", { L: l, level, m }),
      noteNew: (l: string, m: number, n = "") =>
        n ? s("letter.noteNewTip", { L: l, m, N: n }) : s("letter.noteNew", { L: l, m }),
      /** with every letter open the mark is not of the accuracy alone */
      noteNewLast: (l: string, m: number) => s("letter.noteNewLast", { L: l, m }),
    },
    checkin: {
      title: s("checkin.title"),
      no: s("checkin.no"),
      little: s("checkin.little"),
      yes: s("checkin.yes"),
      to: { no: s("checkin.toBasics"), little: s("checkin.toLearn"), yes: s("checkin.toPractice") },
      calm: s("checkin.calm"),
    },
    finish: {
      title: (n: number) => s("finish.title", { n }),
      /** each count in its own form for the number */
      took: (days: number, rounds: number, wpm: number) =>
        `${s("finish.took", { days }, days)} · ${rounds} ${s("finish.rounds", {}, rounds)} · ${wpm} ${s("live.wpm")}`,
      start: s("finish.start"),
      stay: s("finish.stay"),
    },
    skilled: {
      title: s("skilled.title"),
      why: (wpm: number, p: number) => s("skilled.why", { wpm, p }),
    },
    newWords: { title: (n: number) => s("newWords.title", { n: written(n) }), some: s("newWords.some") },
    toLearn: {
      title: s("toLearn.title"),
      why: (wpm: number, p: number) => s("toLearn.why", { wpm, p }),
      go: s("toLearn.go"),
    },
    result: {
      again: s("result.again"),
      accuracy: s("result.accuracy"),
      speed: s("result.speed"),
      steadiness: s("result.steadiness"),
      tip: {
        accuracy: s("result.tip.accuracy"),
        speed: s("result.tip.speed"),
        steadiness: s("result.tip.steadiness"),
      },
      now: s("result.now"),
      byWord: s("result.byWord"),
      goalUp: (from: number, to: number) => s("result.goalUp", { from, to }),
      goalSet: (n: number) => s("result.goalSet", { n }),
      levelDown: (n: number) => s("result.levelDown", { n: written(n) }),
      /** want is a space where the letter typed was one too many after the word */
      struck: (typed: string, want: string, word: string) =>
        want === " " ? s("result.struckExtra", { typed, word }) : s("result.struck", { typed, want, word }),
      inaccurate: (p: number, words: number) => s("result.inaccurate", { p, words: written(words) }),
      over: (left: number, words: number) => s("result.over", { left, words: written(words) }, left),
      passed: s("result.passed"),
      measuring: (n: number, of: number) => s("result.measuring", { n, of }),
      closer: (left: number, words: number) => s("result.closer", { left, words: written(words) }, left),
    },
    stats: {
      none: s("stats.none"),
      finished: (n: number) => s("stats.finished", { n }, n),
      restarts: (n: number) => s("stats.restarts", { n }, n),
      allOpen: s("stats.allOpen"),
      toPractice: s("stats.toPractice"),
      topLevel: s("stats.topLevel"),
      last: s("stats.last"),
      struck: s("stats.struck"),
      average: s("stats.average"),
      lately: (n: number) => s("stats.lately", { n }),
      record: s("stats.record"),
      byRound: s("stats.byRound"),
      all: (n: number) => s("stats.all", { n }, n),
      today: (n: number) => s("stats.today", { n }),
      owned: (n: number, all: number) => s("stats.owned", { n, all }),
      back: s("stats.back"),
    },
    data: {
      progress: s("data.progress"),
      export: s("data.export"),
      import: s("data.import"),
      resetButton: s("data.resetButton"),
      restartLearn: s("data.restartLearn"),
      reset: s("data.reset"),
      confirmLearn: s("data.confirmLearn"),
      confirmReset: s("data.confirmReset"),
      learnErased: s("data.learnErased"),
      allErased: s("data.allErased"),
      confirmImport: (n: number) => s("data.confirmImport", { n }, n),
      replace: s("data.replace"),
      cancel: s("data.cancel"),
      imported: (n: number) => s("data.imported", { n }, n),
      importFail: s("data.importFail"),
    },
    basics: {
      name: {
        hands: s("basics.name.hands"),
        wave: s("basics.name.wave"),
        ladder: s("basics.name.ladder"),
        words: s("basics.name.words"),
      },
      how: {
        hands: s("basics.how.hands"),
        wave: s("basics.how.wave"),
        ladder: s("basics.how.ladder"),
        words: s("basics.how.words"),
      },
      doneText: (n: number) => s("basics.doneText", { n }, n),
      doneKeys: s("basics.doneKeys"),
      rounds: (n: number, of: number) => s("basics.rounds", { n, of }),
      passed: s("basics.passed"),
      start: s("basics.start"),
    },
    games: {
      tab: s("games.tab"),
      title: s("games.title"),
      play: s("games.play"),
      playOn: s("games.playOn"),
      learn: (n: number) => s("games.learn", { n }, n),
      name: { echo: s("games.name.echo"), rain: s("games.name.rain"), blind: s("games.name.blind") },
      what: { echo: s("games.what.echo"), rain: s("games.what.rain"), blind: s("games.what.blind") },
      /** what to reach in a game, and what ends it */
      goal: {
        echo: s("games.goal.echo"),
        rain: s("games.goal.rain"),
        blind: (n: number) => s("games.goal.blind", { n }),
      },
      /** how to play it, in three steps */
      steps: {
        echo: [s("games.step.echo.1"), s("games.step.echo.2"), s("games.step.echo.3")],
        rain: [s("games.step.rain.1"), s("games.step.rain.2"), s("games.step.rain.3")],
        blind: [s("games.step.blind.1"), s("games.step.blind.2"), s("games.step.blind.3")],
      },
      /** what to do at this moment of a game */
      do: {
        watch: s("games.do.watch"),
        repeat: s("games.do.repeat"),
        right: s("games.do.right"),
        slip: s("games.do.slip"),
        catch: s("games.do.catch"),
        find: s("games.do.find"),
        shown: s("games.do.shown"),
      },
      stages: [s("games.stage.1"), s("games.stage.2"), s("games.stage.3")],
      go: s("games.go"),
      watch: s("games.watch"),
      repeat: s("games.repeat"),
      left: (n: number) => s("games.left", { n }),
      paused: s("games.paused"),
      lives: (n: number) => s("games.lives", { n }, n),
      score: (n: number) => s("games.score", { n }),
      points: s("games.points"),
      best: (n: number) => s("games.best", { n }),
      result: {
        echo: (n: number) => s("games.result.echo", { n }, n),
        rain: (n: number) => s("games.result.rain", { n }, n),
        blind: (n: number) => s("games.result.blind", { n }, n),
      },
      newBest: s("games.newBest"),
      record: (n: number) => s("games.record", { n }),
      none: s("games.none"),
      hard: (letters: string) => s("games.hard", { keys: [...up(letters)].join(", ") }),
      again: s("games.again"),
      back: s("games.back"),
    },
    warn: { caps: s("warn.caps") },
    pause: { words: s("pause.words"), away: s("pause.away"), kept: s("pause.kept") },
    tired: s("tired"),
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
}

/** storedLang is the language chosen before, else the browser's own if the site has it. */
export function storedLang(): Lang {
  const l = kept<unknown>("lang", globalThis.navigator?.language?.slice(0, 2));
  return LANGS.includes(l as Lang) ? (l as Lang) : "en";
}

/** T is the texts of the language in use. */
export const T = $state(build(storedLang()));

export function useLang(lang: Lang) {
  Object.assign(T, build(lang));
}
