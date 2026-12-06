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

/** A piece of a text: words, or a letter that stands in a tile. */
export interface Part {
  text: string;
  letter: boolean;
}

/** tiles cuts a text at its letter gaps ({L}, {N}) and fills each with its letter in capitals. */
const tiles = (text: string, letters: Record<string, string>): Part[] =>
  text
    .split(/\{([A-Z])\}/)
    .map((p, i) => (i % 2 ? { text: up(letters[p] ?? p), letter: true } : { text: p, letter: false }))
    .filter((p) => p.text);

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
      settings: s("nav.settings"),
      theme: s("nav.theme"),
      language: s("nav.language"),
    },
    /** idea: the site's motto, plain; ideaBright: which of its words is the bright one */
    idea: s("idea").replace(/\*/g, ""),
    ideaBright: Math.max(
      0,
      s("idea")
        .split(" ")
        .findIndex((w) => w.startsWith("*")),
    ),
    goalDone: { title: s("goalDone.title"), text: s("goalDone.text"), keep: s("goalDone.keep") },
    footer: {
      today: s("footer.today"),
      goal: s("footer.goal"),
      goalOff: s("footer.goalOff"),
      goalMin: (n: number) => s("footer.goalMin", { n }),
      todayTip: s("footer.todayTip"),
      rounds: (n: number) => s("footer.rounds", {}, n),
      newRound: s("footer.newRound"),
      keyboard: s("footer.keyboard"),
      modes: s("footer.modes"),
      steps: s("footer.steps"),
      github: s("footer.github"),
    },
    what: { learn: s("what.learn"), reinforce: s("what.reinforce") },
    live: {
      wpm: s("live.wpm"),
      acc: s("live.acc"),
      seconds: s("live.seconds"),
      ms: s("live.ms"),
      rounds: (n: number) => s("live.rounds", {}, n),
    },
    kind: {
      label: s("kind.label"),
      "": s("kind.usual"),
      weak: s("kind.weak"),
      sprint: s("kind.sprint"),
      seconds: s("kind.seconds"),
      tip: {
        "": s("kind.tip.usual"),
        weak: s("kind.tip.weak"),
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
    },
    standing: (u: number, of: number) => s("standing", { up: u, of }),
    toNext: (left: number, w: string) => s("toNext", { left, words: w }, left),
    guide: {
      modes: { title: s("guide.modes.title"), text: s("guide.modes.text") },
      top: { title: s("guide.top.title"), text: s("guide.top.text") },
      keyboard: { title: s("guide.keyboard.title"), text: s("guide.keyboard.text") },
      day: { title: s("guide.day.title"), text: s("guide.day.text") },
      keys: { title: s("guide.keys.title"), text: s("guide.keys.text") },
      step: (n: number, of: number) => s("guide.step", { n, of }),
      next: s("guide.next"),
      back: s("guide.back"),
      skip: s("guide.skip"),
      done: s("guide.done"),
    },
    keyboard: { hands: s("keyboard.hands"), colors: s("keyboard.colors") },
    /** name: what a screen reader calls a part of the page that has no words of its own */
    name: {
      text: s("name.text"),
      line: s("name.line"),
      result: s("name.result"),
      progress: (p: number) => s("name.progress", { p }),
      gauge: (letter: string, p: number, mark: number) => s("name.gauge", { L: up(letter), p, mark }),
      space: s("name.space"),
    },
    letter: {
      newTitle: s("letter.newTitle"),
      hold: s("letter.hold"),
      held: s("letter.held"),
      anyKey: s("letter.anyKey"),
      soon: s("letter.soon"),
      start: s("letter.start"),
      openOf: (n: number, all: number) => s("letter.openOf", { n, all }),
      home: (l: string, bump: boolean) => s("letter.home", { L: up(l) }) + (bump ? ` ${s("letter.bump")}` : ""),
      reach: (dir: "up" | "down", home: string) => s("letter.reach", { dir: s(`letter.${dir}`), home: up(home) }),
      next: s("letter.next"),
      accuracy: (p: number) => s("letter.accuracy", { p }),
      mastery: s("letter.mastery"),
      pick: s("letter.pick"),
      unpick: s("letter.unpick"),
      toUnlock: (p: number) => s("letter.toUnlock", { p }),
    },
    checkin: {
      title: s("checkin.title"),
      no: s("checkin.no"),
      little: s("checkin.little"),
      yes: s("checkin.yes"),
      why: s("checkin.why"),
      start: (n: number) => s("checkin.start", { n }, n),
      toReinforce: s("checkin.toReinforce"),
      calm: s("checkin.calm"),
    },
    finish: {
      title: s("finish.title"),
      // two counts, each in its own form: the days in the sentence, the rounds after it
      took: (n: number, days: number, rounds: number) =>
        `${s("finish.took", { n, days }, days)} · ${rounds} ${s("footer.rounds", {}, rounds)}`,
      next: s("finish.next"),
      words: s("finish.words"),
      speed: s("finish.speed"),
      start: s("finish.start"),
      stay: s("finish.stay"),
    },
    result: {
      next: s("result.next"),
      accuracy: s("result.accuracy"),
      speed: s("result.speed"),
      steadiness: s("result.steadiness"),
      against: s("result.against"),
      pairs: s("result.pairs"),
      best: (n: number) => s("result.best", { n }),
      byWord: s("result.byWord"),
      mistake: s("result.mistake"),
      slowest: s("result.slowest"),
      mistakes: s("result.mistakes"),
      time: s("result.time"),
      markReached: s("result.markReached"),
      goalReached: s("result.goalReached"),
      goalUp: (from: number, to: number) => s("result.goalUp", { from, to }),
      letter: (l: string) => s("result.letter", { L: up(l) }),
      levelUp: (n: number) => s("result.levelUp", { n }),
      levelDown: (n: number) => s("result.levelDown", { n }),
      struck: s("result.struck"),
      passed: (name: string) => s("result.passed", { name }),
      correct: s("result.correct"),
      wrong: s("result.wrong"),
      extra: s("result.extra"),
      missed: s("result.missed"),
    },
    stats: {
      none: s("stats.none"),
      next: { learn: s("stats.next.learn"), reinforce: s("stats.next.reinforce") },
      letters: s("stats.letters"),
      finished: (n: number) => s("stats.finished", { n }, n),
      restarts: (n: number) => s("stats.restarts", { n }, n),
      allOpen: s("stats.allOpen"),
      toReinforce: s("stats.toReinforce"),
      bring: (l: string, at: number, next: string) => s("stats.bring", { L: up(l), at, N: up(next) }),
      /** the same texts with their letters apart: a stand-alone O reads as a zero */
      tiled: {
        bring: (l: string, at: number, next: string) => tiles(s("stats.bring", { at }), { L: l, N: next }),
      },
      topLevel: s("stats.topLevel"),
      slips: (l: string, n: number) => s("stats.slips", { L: up(l) }, n),
      up: (d: number) => s("stats.up", { d }),
      down: (d: number) => s("stats.down", { d }),
      steady: s("stats.steady"),
      record: s("stats.record"),
      byRound: s("stats.byRound"),
      byKey: s("stats.byKey"),
      mark: s("stats.mark"),
      byKeySpeed: s("stats.byKeySpeed"),
      opened: s("stats.opened"),
      perLetter: s("stats.perLetter"),
      left: (n: number) => s("stats.left", { n }),
      now: s("stats.now"),
      aDay: s("stats.aDay"),
      owned: s("stats.owned"),
      typing: s("stats.typing"),
      days: (n: number) => s("stats.days", {}, n),
      inRow: s("stats.inRow"),
      min: s("stats.min"),
      hours: s("stats.hours"),
      slowPairs: s("stats.slowPairs"),
      back: s("stats.back"),
    },
    settings: {
      title: s("settings.title"),
      backup: s("settings.backup"),
      all: s("settings.all"),
      caret: s("settings.caret"),
      glides: s("settings.glides"),
      jumps: s("settings.jumps"),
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
      first: s("settings.first"),
      replayIntro: s("settings.replayIntro"),
      replayGuide: s("settings.replayGuide"),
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
    warn: { caps: s("warn.caps"), layout: s("warn.layout") },
    pause: { quiet: s("pause.quiet"), away: s("pause.away") },
    tired: s("tired"),
    save: { failed: s("save.failed"), again: s("save.again"), done: s("save.done"), saving: s("save.saving") },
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
