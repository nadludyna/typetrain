<script module lang="ts">
  /** the message that the server is away is about a text that did not come, here or in the mode open before; not about
   * stats or a setting, of which the next words say nothing */
  let unanswered = false;
</script>

<script lang="ts">
  // The typing screen every mode shares: the text, the caret, the line under them and what the keys of the board show. Its
  // words come from a Source (modes/); the rules of a press are in core/round.ts.
  import { tick, untrack } from "svelte";
  import { letterOf } from "../core/keys";
  import { breakLines, columns } from "../core/lines";
  import { EASE, reduced } from "../core/motion";
  import { type Pause, pauseAfter } from "../core/pause";
  import { canRetry, Erased, RETRY_MS } from "../core/api";
  import { type Draw, Mark, type Pace, Round } from "../core/round";
  import { app } from "../core/state.svelte";
  import { keys } from "../core/route.svelte";
  import { T } from "../core/texts.svelte";
  import { stash, unstash } from "../modes/kept";
  import { whole as rounded } from "../modes/look";
  import type { ModeView } from "../modes/modes";
  import type { Live, RoundResult } from "../modes/result";
  import Opened from "../modes/Opened.svelte";
  import Result from "../modes/Result.svelte";
  import type { Card, Source } from "../modes/source";
  import { dismiss, toast } from "../ui/messages.svelte";
  import { board, Layer, VIEW_MS } from "./boardState.svelte";
  import Caret from "./Caret.svelte";

  let { source, view, after }: {
    source: Source;
    /** what belongs to the mode: its line under the text and its keys */
    view: ModeView;
    /** shows a card and resolves when it is closed */
    after: (c: Card) => Promise<void>;
  } = $props();
  const Line = $derived(view.line);

  const SAVING_MS = 400; // a save, or the next words, that take longer say so: on a fast connection nothing flickers
  const WORDS_MS = 150; // new words at the end of the text fade in

  let chars = $state<string[]>([]);
  let marks = $state<Mark[]>([]);
  let slips = $state<string[]>([]);
  let extras = $state<Record<number, string[]>>({});

  let pos = $state(0);
  let typed = $state(0);
  let presses = $state(0); // of the round
  let started = $state(false);
  let back = $state(-1); // where the words that came back after a mistake begin, -1 for none
  let pause = $state<Pause>("");
  let woke = 0; // when a key that typed nothing last ended a pause
  /** the round just finished: it stands in the place of the text until the typist goes on */
  let shown = $state.raw<RoundResult | null>(null);
  let numbers = $state.raw<Live["numbers"]>(null); // of the round being typed, up to its last whole word
  let busy = $state(false);
  let ended = $state(false); // this text's round is over: a text it left in the middle has no key to press
  let saving = $state(false); // a round's end on its way to the server, for longer than SAVING_MS
  let late = $state(false); // the text is typed to its end, or there is none, and the next words are still on their way
  let queue: Promise<void> = Promise.resolve();
  let asked: number[] = []; // the round's portions asked for and not in yet, oldest first
  let missed = -1; // a portion that did not come: asked again when the next one is done, instead of it
  let generation = 0;

  let box = $state<HTMLDivElement>();
  let slide = $state<HTMLDivElement>();
  let cell = $state<HTMLElement>(); // one character of the text, to measure
  let spans: HTMLSpanElement[] = $state([]);
  let texts = $state(0); // the texts shown so far: a new one is a new element, so nothing glides over from the old one

  // The text is set in lines of `cols` characters (core/lines.ts). --lines of them are shown (app.css): three, fewer in
  // a short window. With three, the line being typed is the middle one from the second line on; with fewer, the first
  let cols = $state(0);
  let shownLines = $state(3);
  let starts = $state.raw<number[]>([]); // the index each line begins at
  const firsts = $derived(new Set(starts.slice(1)));
  const row = $derived(Math.max(0, starts.findLastIndex((s) => s <= pos)));
  let whole = $state(false); // the round's last word is on the screen: no line comes after the last one
  const scroll = $derived.by(() => {
    if (shown) return 0; // the round from its beginning
    const to = row - (shownLines >= 3 ? 1 : 0);
    if (!whole) return Math.max(0, to);
    // a text of fewer lines stands at the top of its place: the words that come back go on under it, and nothing moves
    return Math.max(0, Math.min(to, starts.length - shownLines));
  });

  const slots = $derived(source.words());
  /** how much lower than its first line the text begins, in lines: one shorter than its place stands in the middle of it,
   * from its first key to its end. The words that come back have the room under it. */
  const low = $derived.by(() => {
    if (shownLines < 3) return 0;
    const words = chars.join("").split(" ").filter(Boolean);
    if (words.length < slots) return 0; // more of it is on the way
    const end = words.slice(0, slots).join(" ").length;
    return Math.max(0, shownLines - starts.filter((s) => s < end).length) / 2;
  });
  const next = $derived(chars[pos] ?? "");

  let paces = $state.raw<Pace[]>([]); // how fast each word was, of the round typed or, until it is begun, of the last one
  /** the colour of each letter that did its work: the presses that counted of the letters a round is about */
  let lit = $state.raw<string[]>([]);
  /** the colour of the letters to come that the words of the round were chosen for */
  let aims = $state.raw<string[]>([]);
  /** measureWords is how fast each word was, once one more or one less of them is typed. */
  function measureWords() {
    paces = round.paces();
  }

  // what the round marks is drawn here
  const draw: Draw = {
    mark: (i, m, slip) => {
      marks[i] = m;
      slips[i] = slip;
    },
    extras: (at, letters) => {
      extras[at] = letters;
    },
  };
  // the round being typed. One without words takes no keys: it is here before the first text and after a round's end
  let round = new Round(draw);

  function add(portions: string[][]) {
    const before = chars.length;
    round.append(portions);
    // the server sends whole portions: what is after the round's last letter is not shown
    const end = round.endAt < 0 ? round.text.length : round.endAt;
    chars.push(...round.text.slice(before, end));
    aims = source.aims(round.text.slice(0, end));
    marks.push(...round.marks.slice(before, end));
    slips.push(...round.slips.slice(before, end));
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
    if (cell) watch.observe(cell); // larger letters in the same place
    return () => watch.disconnect();
  });

  /** load puts a new round on the screen once its text is there. Until then the round in progress stays as it is: if no
   * text comes, it can still be typed. */
  async function load() {
    const id = ++generation;
    clearTimeout(waiting);
    busy = true;
    try {
      const { words } = await source.start();
      answered();
      if (id !== generation) return;
      clear();
      round = new Round(draw, source.words());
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
    lit = [];
    aims = [];
    marks = [];
    slips = [];
    extras = {};
    starts = [];
    pos = typed = presses = 0;
    shown = null;
    numbers = null;
    paces = [];
    back = -1;
    started = ended = saving = whole = false;
    pause = "";
    app.focus = false;
    queue = Promise.resolve();
    asked = [];
    missed = -1;
  }

  let waiting: ReturnType<typeof setTimeout> | undefined;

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
    started = round.startTime !== null;
    pause = "";
    if (!app.focus) {
      app.focus = true;
      box?.scrollIntoView({ block: "nearest" }); // zoomed in far, the text may be below the window's edge
    }
    pos = round.pos;
    presses++;
    lit = source.lit(round);
    const word = round.wordsTyped > typed;
    typed = round.wordsTyped;
    if (word) {
      measureWords();
      const wpm = round.wpm();
      if (wpm !== null) numbers = { wpm, accuracy: round.accuracy() };
    }
    if (out.portionDone >= 0) more(missed >= 0 ? missed : out.portionDone);
    // the words that had a mistake have come back at the end of the text
    if (round.endAt > chars.length) {
      back = round.backFrom;
      append([]);
    }
    // the text ran out before the round's end and no words are on their way: none will come (the server is
    // gone), so the round ends with what is typed and is saved, or waits in the browser, instead of being stuck
    const stuck = round.done && !asked.length;
    if (out.roundDone || stuck) finish();
  }

  function more(k: number) {
    fetch(k, async (r) => {
      const words = await source.next(r);
      if (words.length) answered(); // with none the round has all its words, and the server was not asked
      if (r !== round) return;
      missed = -1;
      if (words.length) append(words);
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
    const from = chars.length;
    add(words);
    void fadeIn(from);
  }

  async function finish() {
    if (busy) return;
    app.focus = false;
    busy = ended = true;
    late = false;
    const id = generation;
    const done = round;
    numbers = { wpm: done.wpm() ?? 0, accuracy: done.accuracy() };
    // the save may take so long that another round is begun meanwhile (the data erased): then nothing of
    // this one is shown over it
    const passed = () => round !== done && round.text !== "";
    const slow = setTimeout(() => (saving = !passed()), SAVING_MS);
    try {
      // words still on their way are not waited for: they are of no use to this round, and a mode opened meanwhile would
      // leave it unsaved
      const result = await source.finish(done).finally(() => {
        clearTimeout(slow);
        if (!passed()) saving = false;
      });
      if (passed()) return;
      if (result.card) void after(result.card);
      else {
        // nothing goes on by itself: the next text is asked for by the key that says so (Result.svelte)
        shown = result;
        show(done);
        started = busy = false;
        round = new Round(draw); // it takes no keys
        return;
      }
    } catch (err) {
      // a round the server turned down is gone; one it could not take now waits in the browser (core/api.ts save). One
      // that a reset erased meanwhile is not missed
      if (!(err instanceof Erased)) toast(canRetry(err) ? T.save.failed : T.save.refused);
    }
    if (id !== generation) return;
    // the next text comes under the card: it is there when the card goes
    busy = false;
    round = new Round(draw);
    started = false; // with the round: the line under the text counts the new one, which has no press yet
    await load();
  }

  /** show leaves the text of a finished round where it was, with the letters that had a mistake marked, those set right too. */
  function show(r: Round) {
    const stop = r.backFrom < 0 ? r.text.length : r.backFrom;
    for (let i = 0; i < chars.length; i++) {
      if (i < stop && r.samples[i]?.errors) marks[i] = Mark.Wrong;
      slips[i] = "";
    }
  }

  keys(onKey);
  function onKey(e: KeyboardEvent) {
    if (e.metaKey || ((e.altKey || e.ctrlKey) && e.key !== "Backspace")) return;
    if (e.key === "Backspace") {
      e.preventDefault();
      if (busy) return;
      // with Ctrl, or Option on a Mac, the whole word back
      round.backspace(e.ctrlKey || e.altKey, e.timeStamp || performance.now());
      pause = "";
      pos = round.pos;
      if (round.wordsTyped < typed) measureWords();
      typed = round.wordsTyped;
      return;
    }
    if (e.key === " ") e.preventDefault();
    if (e.key.length !== 1) return;
    if (e.repeat) return;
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
    press(ch, e.timeStamp || performance.now());
  }

  // The clock. A still moment stops the clock of a words round at its last key
  // (core/pause.ts). That is not announced: the next key goes on as if nothing had happened.
  $effect(() => {
    const timer = setInterval(() => {
      const now = performance.now();
      if (round.startTime === null || round.lastKey === null || busy) return;
      late = round.done && now - round.lastKey >= SAVING_MS;
      const p = pause === "away" ? pause : pauseAfter(now - Math.max(round.lastKey, woke));
      if (p) {
        if (!round.paused) round.pause(round.lastKey);
        // at the end of the text no key goes on until the next words come
        if (p !== pause && !round.done) {
          pause = p;
        }
        if (p === "away") app.focus = false;
      }
    }, 250);
    window.addEventListener("blur", away);
    return () => {
      clearInterval(timer);
      window.removeEventListener("blur", away);
    };
  });

  /** away stops the round: the typist has left for another window, or for a screen opened over the text. */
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
      late = false;
      round = new Round(draw); // the round of the old source is let go
      if (!restore()) load();
    });
  });

  function restore(): boolean {
    const k = unstash(source);
    if (!k) return false;
    generation++;
    clear();
    round = k.round;
    round.draw = draw;
    ({ cols, starts, missed } = k);
    add([]); // the letters and the marks the round holds
    extras = Object.fromEntries(round.extraLetters);
    back = round.backFrom;
    pos = round.pos;
    typed = round.wordsTyped;
    measureWords();
    numbers = typed ? { wpm: round.wpm() ?? 0, accuracy: round.accuracy() } : null;
    started = round.startTime !== null;
    if (started) pause = "away"; // the next letter or space goes on
    if (missed >= 0) more(missed); // words that were on their way when the screen closed
    return true;
  }

  // leaving the screen with a round keeps it for when the mode opens again, its time stopped: the text is the same one
  $effect(() => () => {
    clearTimeout(waiting);
    // what is on its way for this screen (a save's next round, words) lands nowhere: the save itself still goes
    generation++;
    if (!round.text || busy) return;
    round.pause(round.lastKey ?? performance.now());
    stash({
      source,
      round,
      cols,
      starts,
      missed: asked.find((k) => k >= 0) ?? missed,
    });
    round = new Round(draw);
  });

  const kbShown = $derived(app.keyboard[source.mode]);

  const caps = $derived(view.caps());

  // In the first round of a letter of Learn every key is lit (view.guided). Else a letter is lit once the typist stands still
  // before it, and the next time after a miss
  const STUCK_MS = 1500;
  let stuck = $state(false);
  $effect(() => {
    void [pos, texts];
    stuck = false;
    const timer = setTimeout(() => (stuck = true), STUCK_MS);
    return () => clearTimeout(timer);
  });
  const slipped = $derived.by(() => {
    void presses;
    return (round.typedSamples().findLast((s) => s.char === next)?.errors ?? 0) > 0;
  });
  const helped = $derived(view.guided?.() || stuck || slipped);

  const light = $derived(kbShown && helped && !ended && !shown ? next : "");

  board(Layer.screen, () => ({
    // the key asked from memory is seen while it helps, and once the round is over
    caps: Object.fromEntries(Object.entries(caps).map(([key, cap]) => [key, cap.secret && (key === light || shown) ? {} : cap])),
    next: light,
    shown: kbShown,
    fingers: true,
  }));

  // the line under the text: the numbers of the round, and what it waits for
  const live = $derived<Live>({
    numbers: shown && !started ? shown.round : numbers,
    paces,
    slots,
    typing: started,
    count: `${typed} / ${slots}`,
  });
  const waits = $derived(saving ? T.save.saving : late ? T.pause.words : "");
  /** said is the last round in words: a screen reader reads its numbers once, when they come. */
  const said = $derived(
    shown && !started
      ? [
          shown.round.wpm ? `${T.result.speed} ${rounded(shown.round.wpm)} ${T.live.wpm}` : "",
          `${T.result.accuracy} ${rounded(shown.round.accuracy)} %`,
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

<section class="round @container relative flex w-full flex-none flex-col" aria-label={T.name.text} aria-busy={busy} data-text-block>
  <span class="sr-only" aria-live="polite">{said}</span>
  <div class="relative">
    <!-- a little wider than the text, so the caret is whole before its first letter -->
    <div
      bind:this={box}
      class={["typed relative -mr-4 -ml-2 overflow-hidden pr-4 pl-2 sharp-layer [contain:layout_paint]", { away: shown?.opened }]}
      style:height="calc(var(--lines) * 1lh)"
      style:translate="0 calc({low} * 1lh)"
      data-text-window
    >
      <span bind:this={cell} class="invisible absolute" aria-hidden="true">0</span>
      {#key texts}
        <!-- one line tall, so a new line moves it by a percent of itself; the caret is in it and moves with its line -->
        <div bind:this={slide} class={["slide relative h-[1lh]", { glides: shownLines > 1 }]} style:--scroll={scroll}>
          <!-- before the letters in the page, so under their ink. None without a text (the server did not answer): there is
               nothing to type -->
          {#if chars.length && !shown}<Caret col={pos - (starts[row] ?? 0)} {row} line="{cols} {row}" />{/if}
          <div class="relative whitespace-pre {texts > 1 ? 'appear' : ''}" data-text>
            {#each chars as ch, i (i)}{#if firsts.has(i)}<br />{/if}{#if extras[i]?.length}<span class="extra {firsts.has(i + 1) || i === chars.length - 1 ? 'last' : ''}">{extras[i].join("")}</span
                >{/if}<span bind:this={spans[i]} class={[LETTER[marks[i] ?? Mark.Untyped], lit[i] && marks[i] === Mark.Right && "lit", aims[i] && !marks[i] && "aim", back >= 0 && i >= back && !marks[i] && "back"]} style:--lit={lit[i] || undefined} style:--aim={aims[i] || undefined} data-m={marks[i]}>{slips[i] || ch}</span
              >{/each}
          </div>
        </div>
      {/key}
    </div>
  </div>
  {#if shown && !shown.opened}<Result result={shown} go={() => busy || load()} />{:else}<div class={{ away: shown }}><Line {live} {waits} /></div>{/if}
  {#if shown?.opened}<div class="absolute inset-0"><Opened result={shown} go={() => busy || load()} /></div>{/if}
</section>

<style>
  .away {
    visibility: hidden;
  }
  .slide {
    translate: 0 round(var(--scroll) * -100%, var(--dot)); /* whole pixels, as the caret in it */
  }
  /* where only one line is shown the next one is there at once: else the caret would be out of sight on its way in */
  .glides {
    transition: translate 140ms var(--ease);
  }
</style>
