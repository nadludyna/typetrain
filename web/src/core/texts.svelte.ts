// Every text the page shows, in each language of the site. The words live in
// one flat table per language (texts/); a language without a text falls back
// to English. Here they are put in the shape the page reads: plain texts, and
// functions for texts with something filled in or with forms for numbers
// (chosen by the language's own rules). T is reactive: a new language redraws
// only the words.

import { kept } from "./stored";
import { en, type Key, type Table } from "./texts/en";
import { pl } from "./texts/pl";
import { ru } from "./texts/ru";

export const LANGS = ["en", "pl", "ru"] as const;
export type Lang = (typeof LANGS)[number];

const tables: Record<Lang, Table> = { en, pl, ru };

const up = (s: string) => s.toUpperCase();

/** words reads a language's texts: s(key, fill, count) is the text with its gaps filled, in the form for count. */
function words(lang: Lang) {
  const rules = new Intl.PluralRules(lang);
  const order = lang === "en" ? ["one", "other"] : ["one", "few", "many"];
  return (key: Key, fill: Record<string, string | number> = {}, count?: number) => {
    const text = tables[lang][key] ?? en[key];
    const forms = text.split(" | ");
    const form = count === undefined ? 0 : Math.max(0, order.indexOf(rules.select(count)));
    return (forms[Math.min(form, forms.length - 1)] ?? text).replace(/\{(\w+)\}/g, (m, name: string) =>
      name in fill ? String(fill[name]) : m,
    );
  };
}

function build(lang: Lang) {
  const s = words(lang);
  // a finger's name by its code (lp … rp, th), for the stats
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
      welcome: s("nav.welcome"),
      learn: s("nav.learn"),
      reinforce: s("nav.reinforce"),
      stats: s("nav.stats"),
      theme: s("nav.theme"),
      language: s("nav.language"),
    },
    footer: {
      rounds: (n: number) => s("footer.rounds", {}, n),
      keyboard: s("footer.keyboard"),
      modes: s("footer.modes"),
      steps: s("footer.steps"),
      github: s("footer.github"),
      reset: s("footer.reset"),
    },
    what: { basics: s("what.basics"), learn: s("what.learn"), reinforce: s("what.reinforce") },
    live: {
      wpm: s("live.wpm"),
      seconds: s("live.seconds"),
      ms: s("live.ms"),
    },
    kind: {
      label: s("kind.label"),
      "": s("kind.usual"),
      sprint: s("kind.sprint"),
      seconds: s("kind.seconds"),
      tip: {
        "": s("kind.tip.usual"),
        sprint: s("kind.tip.sprint"),
      } as Record<string, string>,
    },
    difficulty: {
      label: s("difficulty.label"),
      "": s("difficulty.normal"),
      expert: s("difficulty.expert"),
      master: s("difficulty.master"),
      tip: { none: s("difficulty.tip.none"), limit: (n: number) => s("difficulty.tip.limit", { n }) },
    },
    words: (n: number) => (n >= 1000 ? `${n / 1000}k` : `${n}`),
    level: { label: s("level.label") },
    goal: {
      label: s("goal.label"),
      speed: s("goal.speed"),
      wpm: (n: number) => s("goal.wpm", { n }),
      full: (n: number) => s("goal.full", { n }),
    },
    standing: (u: number, of: number) => s("standing", { up: u, of }),
    toNext: (left: number, w: string) => s("toNext", { left, words: w }, left),
    picker: { next: s("picker.next"), back: s("picker.back") },
    keyboard: {
      show: s("keyboard.show"),
      hide: s("keyboard.hide"),
      fingers: s("keyboard.fingers"),
    },
    /** name: what a screen reader calls a part of the page that has no words of its own */
    name: {
      text: s("name.text"),
      line: s("name.line"),
      result: s("name.result"),
      gauge: (letter: string, p: number, mark: number) => s("name.gauge", { L: up(letter), p, mark }),
      space: s("name.space"),
    },
    letter: {
      newTitle: s("letter.newTitle"),
      press: (l: string) => s("letter.press", { L: up(l) }),
      openOf: (n: number, all: number) => s("letter.openOf", { n, all }),
      home: (l: string, bump: boolean) => s("letter.home", { L: up(l) }) + (bump ? ` ${s("letter.bump")}` : ""),
      reach: (dir: "up" | "down", home: string) => s("letter.reach", { dir: s(`letter.${dir}`), home: up(home) }),
      next: s("letter.next"),
      mastered: (p: number) => s("letter.mastered", { p }),
      pick: s("letter.pick"),
      unpick: s("letter.unpick"),
      pace: (l: string, ms: number, g: number) => s("letter.pace", { L: up(l), ms, g }),
      toUnlock: (p: number) => s("letter.toUnlock", { p }),
      noteTip: (l: string, p: number, m: number, n: string) => s("letter.noteTip", { L: l, p, m, N: n }),
      noteHold: (l: string, p: number, m: number) => s("letter.noteHold", { L: l, p, m }),
      noteNew: (l: string, m: number, n = "") =>
        n ? s("letter.noteNewTip", { L: l, m, N: n }) : s("letter.noteNew", { L: l, m }),
    },
    guide: {
      open: s("guide.open"),
      title: s("guide.title"),
      lead: s("guide.lead"),
      basics: s("guide.basics"),
      learn: (m: number) => s("guide.learn", { m }),
      reinforce: s("guide.reinforce"),
      screen: s("guide.screen"),
      rail: s("guide.rail"),
      ring: (m: number) => s("guide.ring", { m }),
      colors: s("guide.colors"),
    },
    checkin: {
      title: s("checkin.title"),
      no: s("checkin.no"),
      little: s("checkin.little"),
      yes: s("checkin.yes"),
      why: s("checkin.why"),
      toBasics: s("checkin.toBasics"),
      start: (n: number) => s("checkin.start", { n }, n),
      toReinforce: s("checkin.toReinforce"),
      calm: s("checkin.calm"),
    },
    finish: {
      title: s("finish.title"),
      // two counts, each in its own form: the days in the sentence, the rounds after it
      took: (n: number, days: number, rounds: number) =>
        `${s("finish.took", { n, days }, days)} · ${rounds} ${s("footer.rounds", {}, rounds)}`,
      words: s("finish.words"),
      speed: s("finish.speed"),
      start: s("finish.start"),
      stay: s("finish.stay"),
    },
    skilled: {
      title: s("skilled.title"),
      rounds: (wpm: number, p: number) => s("skilled.rounds", { wpm, p }),
      why: s("skilled.why"),
    },
    toLearn: {
      title: s("toLearn.title"),
      rounds: (wpm: number, p: number) => s("toLearn.rounds", { wpm, p }),
      why: s("toLearn.why"),
      go: s("toLearn.go"),
    },
    result: {
      details: s("result.details"),
      next: s("result.next"),
      again: s("result.again"),
      accuracy: s("result.accuracy"),
      speed: s("result.speed"),
      steadiness: s("result.steadiness"),
      pairs: s("result.pairs"),
      more: s("result.more"),
      letters: s("result.letters"),
      best: (n: number) => s("result.best", { n }),
      byWord: s("result.byWord"),
      markReached: s("result.markReached"),
      goalReached: s("result.goalReached"),
      goalUp: (from: number, to: number) => s("result.goalUp", { from, to }),
      letter: (l: string) => s("result.letter", { L: up(l) }),
      levelUp: (n: number) => s("result.levelUp", { n }),
      levelDown: (n: number) => s("result.levelDown", { n }),
      struck: s("result.struck"),
      passed: (name: string) => s("result.passed", { name }),
      measuring: (n: number, of: number) => s("result.measuring", { n, of }),
      correct: s("result.correct"),
      wrong: s("result.wrong"),
      extra: s("result.extra"),
      missed: s("result.missed"),
    },
    stats: {
      none: s("stats.none"),
      finished: (n: number) => s("stats.finished", { n }, n),
      restarts: (n: number) => s("stats.restarts", { n }, n),
      allOpen: s("stats.allOpen"),
      toReinforce: s("stats.toReinforce"),
      topLevel: s("stats.topLevel"),
      slips: (l: string, n: number) => s("stats.slips", { L: up(l) }, n),
      up: (d: number) => s("stats.up", { d }),
      down: (d: number) => s("stats.down", { d }),
      steady: s("stats.steady"),
      fullPace: (g: number) => s("stats.fullPace", { g }),
      record: s("stats.record"),
      byRound: s("stats.byRound"),
      byKey: s("stats.byKey"),
      mark: s("stats.mark"),
      byKeySpeed: s("stats.byKeySpeed"),
      today: s("stats.today"),
      owned: s("stats.owned"),
      back: s("stats.back"),
    },
    settings: {
      progress: s("settings.progress"),
      export: s("settings.export"),
      import: s("settings.import"),
      restartLearn: s("settings.restartLearn"),
      reset: s("settings.reset"),
      confirmLearn: s("settings.confirmLearn"),
      confirmReset: s("settings.confirmReset"),
      confirmImport: (n: number) => s("settings.confirmImport", { n }, n),
      cancel: s("settings.cancel"),
      imported: (n: number) => s("settings.imported", { n }, n),
      importFail: s("settings.importFail"),
    },
    welcome: {
      title: [0, 1, 2, 3, 4].map((i) => s(`welcome.title.${i}` as Key)),
      text: [0, 1, 2, 3, 4].map((i) => s(`welcome.text.${i}` as Key)),
      doneTitle: s("welcome.doneTitle"),
      doneText: (n: number) => s("welcome.doneText", { n }, n),
      skip: s("welcome.skip"),
      lines: (n: number, of: number) => s("welcome.lines", { n, of }),
      start: s("welcome.start"),
      again: s("welcome.again"),
    },
    warn: { caps: s("warn.caps") },
    pause: { quiet: s("pause.quiet"), away: s("pause.away") },
    tired: s("tired"),
    save: {
      failed: s("save.failed"),
      refused: s("save.refused"),
      again: s("save.again"),
      done: s("save.done"),
      saving: s("save.saving"),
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
