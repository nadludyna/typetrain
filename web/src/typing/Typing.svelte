<script module lang="ts">
  /** the message that the server is away is about a text that did not come, here or in the mode open before; not about
   * stats or a setting, of which the next words say nothing */
  let unanswered = false;
</script>

<script lang="ts">
  // The typing screen every mode shares: the text, the caret, the line under them and what the keys of the board show. Its
  // words come from a Source (modes/); the rules of a press are in core/round.ts. In a mode whose text flows on (Source.
  // flows) one round goes over into the next in the middle of a line, and is saved while the user types on.
  import { tick, untrack } from "svelte";
  import { letterOf } from "../core/keys";
  import { breakLines, columns } from "../core/lines";
  import { EASE, reduced } from "../core/motion";
  import { type Pause, pauseAfter, QUIET_AFTER_MS } from "../core/pause";
  import { canRetry, Erased, RETRY_MS } from "../core/api";
  import { type Draw, Mark, type Pace, Round } from "../core/round";
  import { app } from "../core/state.svelte";
  import { keys } from "../core/route.svelte";
  import { T } from "../core/texts.svelte";
  import { stash, unstash } from "../modes/kept";
  import { whole as rounded } from "../modes/look";
  import type { ModeView } from "../modes/modes";
  import { type Live, msPerKey, type News, type RoundResult } from "../modes/result";
  import type { Card, Source } from "../modes/source";
  import { dismiss, toast } from "../ui/messages.svelte";
  import { board, Layer, VIEW_MS } from "./boardState.svelte";
  import Caret from "./Caret.svelte";
  import SettingsKey from "./SettingsKey.svelte";

  let { source, view, after }: {
    source: Source;
    /** what belongs to the mode: its line under the text, its keys, its space bar */
    view: ModeView;
    /** shows a card and resolves when it is closed */
    after: (c: Card) => Promise<void>;
  } = $props();
  const settings = $derived(view.settings);
  const Line = $derived(view.line);

  const SAVING_MS = 400; // a save, or the next words, that take longer say so: on a fast connection nothing flickers
  const HABIT_MS = 700; // a key this soon after another one goes on typing: a space opens no settings, a letter no round
  const MEANT = 3; // so many letters of the next text, typed without that pause, are no habit: they begin it
  const WORDS_MS = 150; // new words at the end of the text fade in
  const OPENED_MS = 3000; // the one-time animations of a letter that has opened end within this time
  const READ_AHEAD = 14; // so many letters after the caret are read already: new words do not take their place
  const KEEP_LINES = 8; // of an endless text, the lines typed long ago are taken off the page

  let chars = $state<string[]>([]);
  let marks = $state<Mark[]>([]);
  let slips = $state<string[]>([]);
  let extras = $state<Record<number, string[]>>({});

  let pos = $state(0);
  let typed = $state(0);
  let started = $state(false);
  let pressed = Number.NEGATIVE_INFINITY; // when a letter or a space was last pressed, or Tab, or Backspace soon after
  let pause = $state<Pause>("");
  let woke = 0; // when a key that typed nothing last ended a pause
  // the round just finished, until the next one is begun: its numbers stay under that one's text
  let shown = $state.raw<RoundResult | null>(null);
  let opening = $state.raw<RoundResult | null>(null); // the round that has just opened a letter, for OPENED_MS
  let paces = $state.raw<Pace[]>([]); // how fast each word was, of the round typed or, until it is begun, of the last one
  let numbers = $state.raw<Live["numbers"]>(null); // of the round being typed, up to its last whole word
  let holds = false; // letters still typed on from that round begin no other one
  let held: { ch: string; at: number }[] = []; // the last MEANT of them
  let skipped = false; // Tab was pressed while a round was on its way to the server: the next one begins at once
  let busy = $state(false);
  let ended = $state(false); // this text's round is over: a text it left in the middle has no key to press
  let saving = $state(false); // a round's end on its way to the server, for longer than SAVING_MS
  let late = $state(false); // the text is typed to its end, or there is none, and the next words are still on their way
  let gone = $state(0); // a time round's whole seconds gone
  let queue: Promise<void> = Promise.resolve();
  let asked: number[] = []; // the round's portions asked for and not in yet, oldest first
  let missed = -1; // a portion that did not come: asked again when the next one is done, instead of it
  let generation = 0;

  let box = $state<HTMLDivElement>();
  let slide = $state<HTMLDivElement>();
  let cell = $state<HTMLElement>(); // one character of the text, to measure
  let spans: HTMLSpanElement[] = $state([]);
  let texts = $state(0); // the texts shown so far: a new one is a new element, so nothing glides over from the old one
  let same = $state(false); // it is the old text without its first lines, so it does not fade in

  // The text is set in lines of `cols` characters (core/lines.ts). --lines of them are shown (app.css): three, fewer in
  // a short window. With three, the line being typed is the middle one from the second line on; with fewer, the first
  let cols = $state(0);
  let shownLines = $state(3);
  let starts = $state.raw<number[]>([]); // the index each line begins at
  const firsts = $derived(new Set(starts.slice(1)));
  const row = $derived(Math.max(0, starts.findLastIndex((s) => s <= pos)));
  let whole = $state(false); // the round's last word is on the screen: no line comes after the last one
  const scroll = $derived.by(() => {
    const to = row - (shownLines >= 3 ? 1 : 0);
    return Math.max(0, whole ? Math.min(to, starts.length - shownLines) : to);
  });

  const length = $derived(source.length());
  // a time round's seconds left, from the present length: a sprint's comes with the stats, which may be later than its text
  const left = $derived(length.kind === "time" ? Math.max(0, length.n - gone) : 0);
  const next = $derived(chars[pos] ?? "");

  // An endless text holds the words of the rounds before too: `base` is where the present one begins in it, so all that
  // is on the screen is counted from there, and a Round counts from 0
  let base = 0;
  // what the round marks is drawn here
  const drawFrom = (from: number): Draw => ({
    mark: (i, m, slip) => {
      marks[from + i] = m;
      slips[from + i] = slip;
    },
    extras: (at, letters) => {
      extras[from + at] = letters;
    },
  });
  // the round being typed. One without words takes no keys: it is here before the first text and after a round's end
  let round = new Round(drawFrom(0));
  let mine: Record<string, [number, number]> = {}; // its presses of each letter: a part of app.liveLetters

  function add(portions: string[][]) {
    const before = chars.length;
    round.append(portions);
    // the server sends whole portions: what is after the round's last letter is not shown
    const end = round.endAt < 0 ? round.text.length : round.endAt;
    chars.push(...round.text.slice(before - base, end));
    marks.push(...round.marks.slice(before - base, end));
    slips.push(...round.slips.slice(before - base, end));
    setLines(before);
    whole = round.endAt >= 0;
    late = false;
  }

  /** setLines breaks the text into lines from its last line on; the letters before `kept` stay on theirs. */
  function setLines(kept: number) {
    if (!cols) measure();
    const from = starts.at(-1) ?? 0;
    starts = [...starts.slice(0, -1), ...breakLines(chars.join(""), cols, { from, kept, end: round.endAt >= 0 })];
  }

  /** measure reads how many characters and lines the window has room for. On a change the text is set anew, at once: a
   * glide from the old place would show the caret outside the lines or away from its letter. */
  function measure() {
    if (!box?.clientWidth || !cell) return; // the screen is hidden
    const style = getComputedStyle(box);
    const room = Number(style.getPropertyValue("--lines"));
    const width = box.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
    const fit = columns(width, Number.parseFloat(getComputedStyle(cell).width));
    if (fit === cols && room === shownLines) return;
    shownLines = room;
    if (fit !== cols) {
      cols = fit;
      starts = [];
      if (chars.length) setLines(0);
    }
    void tick().then(() => {
      for (const glide of slide?.getAnimations({ subtree: true }) ?? []) glide.finish();
    });
  }
  $effect(() => {
    if (!box) return;
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    return () => watch.disconnect();
  });

  /** load puts a new round on the screen once its text is there. Until then the round in progress stays as it is: if no
   * text comes, it can still be typed. */
  async function load() {
    const id = ++generation;
    clearTimeout(waiting);
    begun = performance.now();
    busy = true;
    const { mode } = source;
    const l = source.length();
    try {
      const { words, focus, pairs } = await source.start();
      answered();
      if (id !== generation) return;
      app.leans[mode] = { focus, pairs };
      clear();
      round = new Round(drawFrom(0), l.kind === "words" && !source.flows ? l.n : 0);
      same = false;
      texts++;
      add(words);
    } catch {
      noText();
      if (id === generation) {
        // the text shown is of a round that has ended: it goes, and the page says that the next one comes by itself
        if (!round.text) {
          clear();
          late = true;
        }
        waiting = setTimeout(load, RETRY_MS);
      }
    } finally {
      if (id === generation) busy = false;
      app.firstText = true;
    }
  }

  function noText() {
    unanswered = true;
    toast(T.server);
  }

  /** answered: words have come, so the message that they do not is no longer true. */
  function answered() {
    if (unanswered) dismiss(T.server);
    unanswered = false;
  }

  /** clear empties the screen of the last round's text and state. */
  function clear() {
    chars = [];
    marks = [];
    slips = [];
    extras = {};
    starts = [];
    pos = typed = gone = base = 0;
    app.liveLetters = {};
    mine = {};
    if (!shown) {
      paces = [];
      numbers = null;
    }
    started = ended = saving = whole = false;
    pause = "";
    app.focus = false;
    queue = Promise.resolve();
    asked = [];
    missed = -1;
  }

  // Tab pressed again and again gives a new text twice a second at most, so the text does not flicker. A letter typed
  // before the next text comes keeps the round it was typed in, and a new text from a setting is the one asked for
  let begun = 0;
  let waiting: ReturnType<typeof setTimeout> | undefined;
  function another() {
    clearTimeout(waiting);
    waiting = setTimeout(load, Math.max(0, begun + VIEW_MS - performance.now()));
  }

  /** begin is the Tab key: in a round it starts another one; after a round the next one is loaded already, or on its way,
   * and it begins. */
  function begin() {
    const after = busy || shown;
    skipped = busy;
    holds = false;
    if (after) putAway();
    else another();
  }

  /** putAway takes the last round's numbers off the line under the text. */
  function putAway() {
    shown = null;
    paces = [];
    numbers = null;
  }

  /** fadeIn fades in the letters from this one on: words that came while typing. Only those in sight: the text goes on
   * below the lines shown. */
  async function fadeIn(from: number) {
    if (reduced()) return;
    await tick();
    const below = starts[scroll + shownLines] ?? chars.length;
    for (let i = from; i < below; i++)
      spans[i]?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: WORDS_MS, easing: EASE });
  }

  function press(ch: string, now: number) {
    if (busy || round.done) return;
    clearTimeout(waiting);
    if (length.kind === "time" && round.elapsed(now) >= length.n * 1000) {
      finish();
      return;
    }
    const at = pos;
    const want = chars[at] ?? "";
    const out = round.type(ch, now);
    if (!out.taken) {
      // a key that types nothing still says the typist is here: the pause's notice goes, and the still time
      // counts from it
      if (pause) {
        pause = "";
        woke = now;
      }
      return;
    }
    if (!started && !source.flows) putAway(); // no other key than one that begins the next round does
    started = round.startTime !== null;
    pause = "";
    if (!app.focus) {
      app.focus = true;
      box?.scrollIntoView({ block: "nearest" }); // zoomed in far, the text may be below the window's edge
    }
    pos = base + round.pos;
    const word = round.wordsTyped > typed;
    typed = round.wordsTyped;
    const ok = marks[at] === Mark.Right;
    if (want !== " " && want !== "")
      for (const of of [app.liveLetters, mine]) {
        const [right = 0, all = 0] = of[want] ?? [];
        of[want] = [right + (ok ? 1 : 0), all + 1]; // only what reads this letter redraws
      }
    if (!ok) app.streak.now = 0;
    if (word) {
      if (length.kind === "words") paces = round.paces();
      const wpm = round.wpm();
      if (wpm !== null) numbers = { wpm, accuracy: round.accuracy() };
      if (source.flows?.(round)) {
        if (paces.at(-1)?.clean) app.addStreak();
        flowOn();
        return;
      }
      if (source.flows && paces.at(-1)?.clean) app.addStreak();
    }
    trim();
    if (out.portionDone >= 0) more(missed >= 0 ? missed : out.portionDone);
    // the text ran out before the round's end and no words are on their way: none will come (the server is
    // gone), so the round ends with what is typed and is saved, or waits in the browser, instead of being stuck
    const stuck = round.done && !asked.length;
    if (out.roundDone || stuck) finish();
  }

  function more(k: number) {
    fetch(k, async (r) => {
      const words = await source.next(k, r);
      if (words.length) answered(); // with none the round has all its words, and the server was not asked
      if (r !== round) return;
      missed = -1;
      append(words);
    });
  }

  /** fetch gets more words for the round, one request after another; k is the portion they are for, -1 for none. */
  function fetch(k: number, get: (r: Round) => Promise<void>) {
    const r = round;
    const waits = asked;
    waits.push(k);
    queue = queue.then(async () => {
      try {
        if (r === round) await get(r);
      } catch {
        noText();
        if (r === round && k >= 0) missed = k;
      } finally {
        waits.shift();
        // the typist got to the text's end while these words were on their way, and they did not come
        if (r === round && !waits.length && round.done && !busy) finish();
      }
    });
  }

  function append(words: string[][]) {
    if (!words.length) return;
    const from = chars.length;
    add(words);
    void fadeIn(from);
  }

  let saves: Promise<void> = Promise.resolve(); // the rounds on their way to the server, one after another

  /** flowOn begins the next round right after the word just typed, with the words that stand there already; the one before
   * is saved meanwhile. */
  function flowOn() {
    const { round: done, mine: letters } = { round, mine };
    base += done.pos;
    round = new Round(drawFrom(base));
    round.append(done.rest());
    mine = {};
    typed = 0;
    paces = [];
    queue = Promise.resolve();
    asked = [];
    missed = -1;
    const next = round;
    const id = generation;
    // before the save: what is typed on while it is under way is timed from here
    saves = saves.then(() => keepRound(done, letters, next, id));
  }

  /** keepRound saves a round that another one has followed, and brings the words that this one leads to into the text. */
  async function keepRound(done: Round, letters: typeof mine, next: Round, id: number) {
    const here = () => id === generation;
    let opened = false;
    try {
      const a = await source.finish(done, here).finally(() => {
        // the saved levels hold these presses now
        if (here()) for (const [l, [right, all]] of Object.entries(letters)) app.liveLetters[l] = less(app.liveLetters[l], right, all);
      });
      if (!here()) return;
      if (a.result.opened) {
        opened = true;
        opening = a.result;
        const mark = a.result;
        setTimeout(() => (opening = opening === mark ? null : opening), OPENED_MS);
      }
      if (a.next) {
        away();
        await after(a.next);
      }
    } catch (err) {
      if (!(err instanceof Erased)) toast(canRetry(err) ? T.save.failed : T.save.refused);
    }
    if (!here() || round !== next) return;
    fetch(-1, async (r) => {
      const { words, focus, pairs } = await source.start(r.soFar());
      answered();
      if (r !== round) return;
      app.leans[source.mode] = { focus, pairs };
      // a new letter comes right after the words that are read already; else the text only gets as long as it was
      if (opened) cutAhead();
      const ahead = r.portions.filter((p) => p.end >= r.pos).length;
      append(opened ? words : words.slice(0, Math.max(0, words.length - ahead)));
    });
  }
  const less = ([a, b]: [number, number] = [0, 0], right: number, all: number): [number, number] => [Math.max(0, a - right), Math.max(0, b - all)];

  /** cutAhead takes the words off the text that the typist does not look at yet. */
  function cutAhead() {
    const at = round.wordEnd(round.pos + READ_AHEAD) + 1;
    if (at >= round.text.length) return;
    round.cut(at);
    const end = base + at;
    chars.length = marks.length = slips.length = end;
    starts = starts.filter((s) => s < end);
  }

  /** trim takes the first lines of a long text off the page, so it does not grow without an end. Not while a line glides. */
  function trim() {
    if (!source.flows || row < KEEP_LINES || pos - (starts[row] ?? pos) < 3) return;
    // the line before this one is still in sight, and the round may be gone back into from its first letter
    const first = Math.min(row - 1, starts.findLastIndex((s) => s <= base));
    const from = starts[first];
    if (!from) return;
    chars = chars.slice(from);
    marks = marks.slice(from);
    slips = slips.slice(from);
    extras = Object.fromEntries(Object.entries(extras).flatMap(([at, letters]) => (Number(at) < from ? [] : [[Number(at) - from, letters]])));
    starts = starts.slice(first).map((s) => s - from);
    base -= from;
    pos -= from;
    round.draw = drawFrom(base);
    same = true;
    texts++;
  }

  async function finish() {
    if (busy) return;
    if (round.startTime === null) return load(); // the words of an endless text ran out right between two rounds
    app.focus = false;
    busy = ended = true;
    late = skipped = false;
    app.leans[source.mode].pairs = []; // the next round names its own
    const id = generation;
    const done = round;
    showClock(performance.now());
    if (length.kind === "time" && left === 0) done.timeUp(length.n);
    numbers = { wpm: done.wpm() ?? 0, accuracy: done.accuracy() };
    // the save may take so long that another round is begun meanwhile (a letter picked, the data erased): then nothing of
    // this one is shown over it. A round that itself moved the word level has no text after it yet, and shows its numbers
    const passed = () => round !== done && round.text !== "";
    const slow = setTimeout(() => (saving = !passed()), SAVING_MS);
    try {
      // words still on their way are not waited for: they are of no use to this round, and a mode opened meanwhile would
      // leave it unsaved
      const a = await source.finish(done, () => id === generation).finally(() => {
        clearTimeout(slow);
        if (!passed()) saving = false;
      });
      if (passed()) return;
      // the saved levels hold the round's presses now: counted on again, a card that holds the next round back would
      // show every letter the round typed higher than it is. In a text begun since they are another round's
      if (id === generation) app.liveLetters = {};
      if (!skipped && !source.flows) {
        shown = a.result;
        holds = !!source.holds;
        held = [];
      }
      // what the round opened (new words, the finish) is an event: it is shown at once, not behind a key
      if (a.next) await after(a.next);
    } catch (err) {
      // a round the server turned down is gone; one it could not take now waits in the browser (core/api.ts save). One
      // that a reset erased meanwhile is not missed
      if (!(err instanceof Erased)) toast(canRetry(err) ? T.save.failed : T.save.refused);
    }
    if (id !== generation) return;
    busy = false;
    round = new Round(drawFrom(0));
    await load();
  }

  /** setUp is the space bar before the first key of a round: it opens the settings. */
  function setUp() {
    if (started || busy) return;
    holds = false; // whoever has been there is done with the last round
    app.setting = true;
  }
  const close = () => {
    app.setting = false;
  };
  const setting = $derived(!!settings && app.setting);

  keys(onKey);
  function onKey(e: KeyboardEvent) {
    // whoever types slowly has longer gaps: twice the usual one of the round just finished is still no pause
    const gap = Math.max(HABIT_MS, shown ? 2 * msPerKey(shown.round.wpm) : 0);
    const typesOn = e.timeStamp - pressed <= Math.min(gap, QUIET_AFTER_MS);
    if (e.key === "Tab") {
      pressed = e.timeStamp;
      e.preventDefault();
      begin();
      return;
    }
    if (e.metaKey || ((e.altKey || e.ctrlKey) && e.key !== "Backspace")) return;
    if (e.key === "Backspace") {
      e.preventDefault();
      // a hand correcting the last round's end is still typing on; after a pause this key begins nothing
      if (typesOn) pressed = e.timeStamp;
      held.pop();
      if (busy) return;
      // with Ctrl, or Option on a Mac, the whole word back
      round.backspace(e.ctrlKey || e.altKey, e.timeStamp || performance.now());
      pause = "";
      pos = base + round.pos;
      if (round.wordsTyped < typed) paces = round.paces();
      typed = round.wordsTyped;
      return;
    }
    if (e.key === " ") e.preventDefault();
    if (e.key.length !== 1) return;
    pressed = e.timeStamp;
    if (e.repeat) return;
    const waits = holds && typesOn;
    if (e.key === " " && settings && !started && !waits) {
      if (!typesOn) setUp();
      return;
    }
    if (e.getModifierState?.("CapsLock")) {
      toast(T.warn.caps);
      return;
    }
    dismiss(T.warn.caps);
    const ch = letterOf(e);
    if (ch !== " " && !/^[a-z]$/.test(ch)) return;
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      document.activeElement.blur();
    }
    const at = e.timeStamp || performance.now();
    if (!waits) {
      holds = false;
      press(ch, at);
      return;
    }
    if (busy) return; // the last text is still on the page
    held = [...held, { ch, at }].slice(-MEANT);
    if (held.length < MEANT || held.some((k, i) => k.ch !== chars[i])) return;
    holds = false;
    for (const k of held) press(k.ch, k.at);
  }

  /** showClock sets a time round's countdown to the time at. */
  function showClock(at: number) {
    if (round.startTime === null) return;
    const now = Math.floor(round.elapsed(at) / 1000);
    if (now === gone) return;
    gone = now;
    if (length.kind === "time") paces = round.pacesOver(length.n / slots, Math.min(gone, length.n));
  }

  // The clock: a time round ends when its time is up. A still moment stops the clock of a words round at its last key
  // (core/pause.ts). That is not announced: whoever types slower than that would be told after every letter. Only a
  // typist who is away is.
  $effect(() => {
    const timer = setInterval(() => {
      const now = performance.now();
      if (round.startTime === null || round.lastKey === null || busy) {
        // a rest right between two rounds of an endless text: nothing runs, and the next key begins the next one
        if (source.flows && started && !busy && now - pressed > QUIET_AFTER_MS) started = app.focus = false;
        return;
      }
      late = round.done && now - round.lastKey >= SAVING_MS;
      // a sprint's clock runs through a still moment: it is a race against the time; leaving the page still stops it
      const p = pause === "away" ? pause : length.kind === "time" ? "" : pauseAfter(now - Math.max(round.lastKey, woke));
      if (p) {
        if (!round.paused) {
          round.pause(round.lastKey);
          showClock(round.lastKey);
        }
        // at the end of the text no key goes on until the next words come
        if (p !== pause && !round.done) {
          pause = p;
        }
        if (p === "away") app.focus = false;
        return;
      }
      showClock(now);
      if (length.kind === "time" && left === 0) finish();
    }, 250);
    window.addEventListener("blur", away);
    return () => {
      clearInterval(timer);
      window.removeEventListener("blur", away);
    };
  });

  /** away stops the round, a sprint too: the typist has left for another window, or for a screen opened over the text. */
  function away() {
    if (round.startTime === null || busy) return;
    round.pause(performance.now());
    pause = "away";
    app.focus = false;
  }
  $effect(() => {
    if (!app.resetting) return;
    untrack(away);
  });

  // A new source (another mode, or what its rounds are made of has changed: the choices of modes/modes.ts) starts a new
  // round, without the last one's numbers. The round that a mode kept while another was open comes back, paused.
  $effect(() => {
    source;
    untrack(() => {
      shown = null;
      holds = late = false;
      round = new Round(drawFrom(0)); // the round of the old source is let go
      opening = null;
      if (!restore()) load();
    });
  });

  function restore(): boolean {
    const k = unstash(source);
    if (!k) return false;
    generation++;
    clear();
    round = k.round;
    round.draw = drawFrom(0);
    ({ cols, starts, missed } = k);
    add([]); // the letters and the marks the round holds
    extras = Object.fromEntries(round.extraLetters);
    pos = round.pos;
    typed = round.wordsTyped;
    paces = round.paces();
    numbers = typed ? { wpm: round.wpm() ?? 0, accuracy: round.accuracy() } : null;
    app.liveLetters = { ...k.letters };
    mine = { ...k.letters };
    started = true;
    pause = "away"; // the next letter or space goes on
    if (round.lastKey !== null) showClock(round.lastKey);
    if (missed >= 0) more(missed); // words that were on their way when the screen closed
    return true;
  }

  // leaving the screen with a round under way keeps it for when the mode opens again, its time stopped
  $effect(() => () => {
    clearTimeout(waiting);
    // what is on its way for this screen (a save's next round, words) lands nowhere: the save itself still goes
    generation++;
    if (round.startTime === null || busy) return;
    round.pause(round.lastKey ?? performance.now());
    stash({
      source,
      round,
      cols: source.flows ? 0 : cols, // its first line may begin with words of the round before: the lines are set anew
      starts: source.flows ? [] : starts,
      missed: asked.find((k) => k >= 0) ?? missed,
      letters: mine,
    });
    round = new Round(drawFrom(0));
  });

  const kbShown = $derived(app.keyboard[source.mode]);
  // a time round is counted in seconds, a stretch of it at a time
  const MANY = 30;
  const slots = $derived(length.kind === "time" ? Math.min(length.n, MANY) : length.n);

  // what the last round changed stays on the keys until the first key of the next one
  const last = $derived(opening ?? (started ? null : shown));
  // the space bar counts the round, the words typed or the seconds of a sprint, or what the mode has it count. Before the
  // round's first key it is the way to the settings of the round, where a mode has them, or blank
  const count = $derived(
    length.kind === "time"
      ? { fill: started && length.n ? 1 - left / length.n : 0, label: `${started ? left : length.n} ${T.live.seconds}` }
      : { fill: typed / length.n, label: `${typed} / ${T.round.words(length.n)}` },
  );
  const bar = $derived(started ? undefined : settings?.bar(setUp));
  const keysNow = $derived(view.caps(last, started));

  board(Layer.screen, () => ({
    caps: keysNow,
    next: kbShown && !ended ? next : "", // a hidden keyboard gives no finger away, on the letter in the text either
    shown: kbShown,
    toggle: () => app.toggleKeyboard(source.mode),
    space: bar ?? (view.bar ? (started ? view.bar() : { fill: 0, label: "" }) : count),
    event: last ?? undefined,
  }));

  // the line under the text: the numbers of the round, and what it waits for or what the last one changed
  const live = $derived<Live>({
    numbers: shown && !started ? shown.round : numbers,
    paces,
    slots,
    typing: started,
    best: !started && !!shown?.best,
  });
  const waits = $derived(saving ? T.save.saving : late ? T.pause.words : pause === "away" ? (app[source.mode]?.tired ? T.tired : T.pause.away) : "");
  const news = $derived<News | null>(waits ? { text: waits, waits: true } : started ? null : (view.news?.(shown) ?? null));
  /** said is the last round in words: a screen reader reads its numbers once, when they come. */
  const said = $derived(
    shown && !started
      ? [
          shown.round.wpm ? `${T.result.speed} ${rounded(shown.round.wpm)} ${T.live.wpm}` : "",
          `${T.result.accuracy} ${rounded(shown.round.accuracy)} %`,
          shown.best ? T.result.best : "",
        ]
          .filter(Boolean)
          .join(", ")
      : "",
  );

  // leaving the screen ends the focus too
  $effect(() => () => {
    app.focus = false;
  });

  // Each kind of mistake has its own look (app.css): a wrong letter is the one that was typed, on a red line; a letter left
  // out stays pale, with a dash in its place; letters too many stand small over the gap after their word
  const LETTER: Record<Mark, string> = {
    [Mark.Untyped]: "text-muted",
    [Mark.Right]: "text-ink",
    [Mark.Wrong]: "text-bad flaw",
    [Mark.Skipped]: "text-muted missed",
  };
</script>

<div class="flex h-full flex-col" data-text-block>
<section class="round @container relative flex w-full flex-none flex-col" aria-label={T.name.text} aria-describedby="controls" aria-busy={busy}>
  <span id="controls" class="sr-only">Tab: {T.result.again}. {T.name.controls}</span>
  <span class="sr-only" aria-live="polite">{said}</span>
  <!-- a little wider than the text, so the caret is whole before its first letter -->
  <div
    bind:this={box}
    class="typed relative -mr-4 -ml-2 overflow-hidden pr-4 pl-2 sharp-layer [contain:layout_paint]"
    style:height="calc(var(--lines) * 1lh)"
    data-text-window
  >
    <span bind:this={cell} class="invisible absolute" aria-hidden="true">0</span>
    {#key texts}
      <!-- one line tall, so a new line moves it by a percent of itself; the caret is in it and moves with its line -->
      <div bind:this={slide} class="slide relative h-[1lh]" class:glides={shownLines > 1} style:--scroll={scroll}>
        <!-- before the letters in the page, so under their ink. None without a text (the server did not answer): there is
             nothing to type -->
        {#if chars.length}<Caret col={pos - (starts[row] ?? 0)} {row} line="{cols} {row}" />{/if}
        <div class="relative whitespace-pre {texts > 1 && !same ? 'appear' : ''}" data-text>
          {#each chars as ch, i (i)}{#if firsts.has(i)}<br />{/if}{#if extras[i]?.length}<span class="extra {firsts.has(i + 1) || i === chars.length - 1 ? 'last' : ''}">{extras[i].join("")}</span
              >{/if}<span bind:this={spans[i]} class={LETTER[marks[i] ?? Mark.Untyped]} data-m={marks[i]}>{slips[i] || ch}</span
            >{/each}
        </div>
      </div>
    {/key}
  </div>
  <Line {live} {news} opened={opening?.opened?.letter} count={kbShown || !started ? "" : (view.bar?.() ?? count).label} />
  <!-- the space bar, small, where the board is hidden: once the round has gone to its place for that (app.css, low) -->
  {#if settings}
    <div class="appear hidden h-(--small-keys) [animation-delay:90ms] pt-6 [.low_&]:flex">
      {#if bar}<SettingsKey {bar} on={setting} {close} />{/if}
    </div>
  {/if}
</section>
{#if settings && setting}<settings.layer {close} />{/if}
</div>

<style>
  .slide {
    translate: 0 round(var(--scroll) * -100%, 1px / var(--zoom)); /* whole pixels, as the caret in it */
  }
  /* where only one line is shown the next one is there at once: else the caret would be out of sight on its way in */
  .glides {
    transition: translate 140ms var(--ease);
  }
</style>
