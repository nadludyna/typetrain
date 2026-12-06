<script lang="ts">
  // The typing screen every mode shares: the text, the caret, the live
  // numbers and the keyboard. Its words come from a Source (modes/); the
  // rules of a press are in core/round.ts.
  import { type Snippet, tick, untrack } from "svelte";
  import { fingerColor, otherLayout } from "../core/keys";
  import { EASE, ms, reduced } from "../core/motion";
  import { type Pause, pauseAfter } from "../core/pause";
  import { ApiError } from "../core/api";
  import { type Draw, Mark, Round } from "../core/round";
  import { app } from "../core/state.svelte";
  import { keys } from "../core/route.svelte";
  import { T } from "../core/texts.svelte";
  import { todayKey } from "../core/today";
  import { type RoundResult, reachedGoal } from "../modes/result";
  import Result from "../modes/Result.svelte";
  import Chip from "../modes/Chip.svelte";
  import { changeChip, deltaMark, MEASURE } from "../modes/look";
  import { stash, unstash } from "../modes/kept";
  import type { Card, Piece, Source } from "../modes/source";
  import { toast } from "../ui/messages.svelte";
  import Picker from "../ui/Picker.svelte";
  import Board from "./Board.svelte";

  let {
    source,
    open = null,
    waiting = "",
    focus = "",
    after,
    lead,
    top,
  }: {
    source: Source;
    open?: Set<string> | null;
    waiting?: string;
    /** focus: a letter the text colours wherever it comes (Learn's newest) */
    focus?: string;
    after: (c: Card) => Promise<void>;
    /** lead: what stands before the live numbers (Learn's ring) */
    lead?: Snippet;
    /** top: the mode's line, the upper part of the text's block: it stands on the text and moves with it */
    top?: Snippet;
  } = $props();

  // lines shown: two, with or without the keyboard, so the text and its bar stand in the same place in every
  // mode and the box is never taller than its words
  const lines = 2;
  const SAVING_MS = 400; // a round's save that takes longer says "saving": on a fast connection nothing flickers
  // the words shown past the one being typed reach this many lines' worth of letters on from it: the second line
  // always has words, short ones or long, and a typed word makes room for the next at the end
  const AHEAD_LINES = 1.5;
  const WORD_MS = 160; // a new word fading in (DESIGN.md, Motion)

  let round: Round;
  let chars = $state<string[]>([]);
  let marks = $state<Mark[]>([]);
  let extras = $state<Record<number, string[]>>({});
  let wordOf: number[] = [];
  let wordAt: number[] = []; // where each word starts in the text
  let spot: boolean[] = []; // the letters of a weak pair its word was picked for, coloured until typed (source.spots)
  let pos = $state(0);
  let endAt = $state(-1); // the position after the round's last letter, -1 until it is loaded
  let typed = $state(0);
  let started = $state(false);
  let pause = $state<Pause>("");
  let busy = $state(false);
  let saving = $state(false); // a round's end on its way to the server, for longer than SAVING_MS
  // the last round's result: one line under the next round's text, where the live numbers stand, until that round
  // is begun; where the mode has more to say of a round (Reinforce), Enter opens it as a screen in the round's place
  let shown = $state<RoundResult | null>(null);
  let opened = $state(false);
  const full = $derived(shown !== null && opened);
  let live = $state({ wpm: 0, acc: 100 });
  let left = $state(0); // a time round's seconds left
  let queue: Promise<void> = Promise.resolve();
  let fetching = 0; // portions asked for and not in yet: a round is kept only without one on its way
  let generation = 0;

  let box = $state<HTMLDivElement>();
  let textEl = $state<HTMLDivElement>();
  let spans: HTMLSpanElement[] = $state([]);
  let caret = $state({ x: 0, y: 0, h: 0, scroll: 0 });
  let caretEl = $state<HTMLSpanElement>();
  // the text's line height and font size: read once, not on every key
  let metrics: { lineH: number; fs: number } | null = null;
  let perLine = $state(0); // letters a line of the text holds, 0 until it is measured

  const length = $derived(source.length());
  // the first word not shown yet. Counted in letters, not read from the page: it changes with a typed word,
  // and a key press reads no layout for it
  const shownUpTo = $derived.by(() => {
    if (!source.oneAtATime) return Number.POSITIVE_INFINITY;
    const words = chars.length ? wordAt.length : 0; // more words came: count again
    const reach = (wordAt[Math.min(typed, words - 1)] ?? 0) + perLine * AHEAD_LINES;
    let w = Math.min(typed + 1, words);
    while (w < words && (wordAt[w] ?? 0) < reach) w++;
    return w;
  });
  const next = $derived(chars[pos] ?? "");
  const progress = $derived(
    length.kind === "words" ? Math.min(1, typed / length.n) : started ? 1 - left / length.n : 0,
  );

  // what the round marks is drawn here
  const draw: Draw = {
    mark: (i, m) => {
      marks[i] = m;
    },
    extras: (at, letters) => {
      extras[at] = letters;
    },
  };

  function add(pieces: Piece[]) {
    const from = round.text.length;
    round.append(pieces.map((p) => p.words));
    let word = wordOf.length ? (wordOf[wordOf.length - 1] ?? 0) + 1 : 0;
    for (let i = from; i < round.text.length; i++) {
      if (wordAt.length === word) wordAt.push(i);
      wordOf.push(word);
      if (round.text[i] === " ") word++;
    }
    if (source.spots) markSpots(pieces, wordAt.length - pieces.reduce((n, p) => n + p.words.length, 0));
    chars.push(...round.text.slice(from));
    marks.push(...round.marks.slice(from));
    endAt = round.endAt;
  }

  // the weak pair each of these words was picked for, every place it stands in the word; first: the first word's number
  function markSpots(pieces: Piece[], first: number) {
    let w = first;
    for (const p of pieces) {
      for (const [k, word] of p.words.entries()) {
        const [why, pair] = (p.why?.[k] ?? "").split(":");
        const start = wordAt[w++];
        if (why !== "pair" || !pair || start === undefined) continue;
        for (let at = word.indexOf(pair); at >= 0; at = word.indexOf(pair, at + 1))
          for (let i = 0; i < pair.length; i++) spot[start + at + i] = true;
      }
    }
  }

  export async function load() {
    const id = ++generation;
    busy = true;
    // a round under way is given up for the new one: its time stays in today's clock
    if (round && !round.done) app.giveUp(app.roundSeconds, todayKey());
    app.roundSeconds = 0;
    const l = source.length();
    round = new Round(draw, l.kind === "words" ? l.n : 0);
    wordOf = [];
    wordAt = [];
    spot = [];
    try {
      const first = await source.start();
      if (id !== generation) return;
      chars = [];
      marks = [];
      extras = {};
      endAt = -1;
      add(first);
      pos = typed = 0;
      app.roundSeconds = 0;
      app.liveLetters = {};
      started = false;
      pause = "";
      app.focus = false;
      live = { wpm: 0, acc: 100 };
      left = l.kind === "time" ? l.n : 0;
      queue = Promise.resolve();
    } catch {
      toast(T.server);
    } finally {
      if (id === generation) busy = false;
      app.firstText = true;
    }
    await tick();
    textEl?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms(120), easing: EASE }); // a new round fades in
    fit();
    shownWords = shownUpTo; // the round's first words came in with it
    place();
  }

  // place puts the caret before the letter to type and scrolls the text so
  // its line is the first of the two, the next one under it: only the caret
  // and the scroll move. Measured on the next frame, when the typed letters
  // are in the page; the caret stands there in that same frame.
  function place() {
    requestAnimationFrame(measure);
  }
  // the words that came into view since the last key fade in: the text grows at its end as words are
  // typed. Opacity only, once a word; nothing with reduced motion.
  let shownWords = 0;
  function reveal() {
    if (shownWords < 0) shownWords = shownUpTo;
    if (shownUpTo <= shownWords) return;
    const from = shownWords;
    shownWords = shownUpTo;
    if (reduced()) return;
    for (const [i, w] of wordOf.entries())
      if (w >= from && w < shownWords) spans[i]?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: WORD_MS, easing: EASE });
  }
  /** fit reads the text's sizes, once: its line, its font, and how many letters a line holds. */
  function fit() {
    const s = spans[0];
    if (metrics || !s || !box) return metrics;
    const cs = getComputedStyle(s);
    const fs = parseFloat(cs.fontSize);
    metrics = { lineH: parseFloat(cs.lineHeight) || s.offsetHeight, fs };
    // every letter is as wide as the first: the font is monospace
    perLine = Math.floor(box.getBoundingClientRect().width / s.getBoundingClientRect().width);
    return metrics;
  }
  function measure() {
    const m = fit();
    reveal();
    const s = spans[Math.min(pos, spans.length - 1)];
    if (!s || !m) return;
    const end = pos >= spans.length;
    const { lineH, fs } = m;
    const line = Math.round(s.offsetTop / lineH);
    // a letter's box runs from the font's ascent to its descent; the caret
    // stands taller than the letters, to be found at a glance: from well over the capitals to under the tails
    caret = { x: s.offsetLeft + (end ? s.offsetWidth : 0), y: s.offsetTop + fs * 0.1, h: fs * 1.15, scroll: line * lineH };
  }

  // each key starts the caret's blink over from its lit part: it holds still
  // while you type and blinks once you stop
  function awake() {
    for (const a of caretEl?.getAnimations() ?? []) if (a instanceof CSSAnimation) a.currentTime = 0;
  }

  function press(ch: string, now: number) {
    if (busy || round.done) return;
    if (length.kind === "time" && round.startTime !== null && now - round.startTime >= length.n * 1000) {
      finish();
      return;
    }
    const at = pos;
    const want = chars[at] ?? "";
    const out = round.type(ch, now);
    started = round.startTime !== null;
    pause = "";
    if (!app.focus) app.focus = true; // typing: the page around the text steps back
    pos = round.pos;
    awake();
    if (out.wordDone) typed = round.wordsTyped;
    // the numbers move with every key; speed waits for a few, before that it is noise
    live = {
      wpm: round.pos >= 5 ? Math.round(round.wpm()) : live.wpm,
      acc: Math.round(round.accuracy()),
    };
    if (want !== " " && want !== "") {
      const ok = marks[at] === Mark.Right;
      const [right = 0, all = 0] = app.liveLetters[want] ?? [];
      app.liveLetters[want] = [right + (ok ? 1 : 0), all + 1]; // only what reads this letter redraws
    }
    if (out.portionDone >= 0) more(out.portionDone);
    if (out.roundDone || (source.maxMistakes && round.mistakes >= source.maxMistakes)) finish();
    else place();
  }

  function more(k: number) {
    const id = generation;
    fetching++;
    queue = queue.then(async () => {
      try {
        if (id !== generation) return;
        const pieces = await source.next(k, round);
        if (id === generation && pieces.length) add(pieces);
      } catch {
        toast(T.server);
      } finally {
        fetching--;
      }
    });
  }

  async function finish() {
    if (busy) return;
    app.focus = false;
    busy = true;
    const id = generation;
    live = { wpm: Math.round(round.wpm()), acc: Math.round(round.accuracy()) };
    try {
      await queue;
      if (id !== generation) return;
      if (!round.typedSamples().length) {
        busy = false;
        await load();
        return;
      }
      const slow = setTimeout(() => (saving = true), SAVING_MS);
      const a = await source.finish(round).finally(() => {
        clearTimeout(slow);
        saving = false;
      });
      // saved, the round is in today's history: its running time stops counting, else it counts twice while its result shows
      app.roundSeconds = 0;
      if (a.show === "strip") {
        shown = a.result;
        opened = false;
        app.speedGoalHit = reachedGoal(a.result);
        // what the round opened (a new letter, the finish) is an event: it is shown at once, not behind a key
        if (a.next) await after(a.next);
      } else await after(a);
    } catch (err) {
      toast(err instanceof ApiError && !err.retryable ? err.message : T.save.failed);
    }
    busy = false;
    if (id === generation) await load();
  }

  // The opened result goes on any key that starts typing: back to the next round, already loaded under it, with
  // a letter as its first one.
  function leave(e: KeyboardEvent) {
    if (busy || e.repeat || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key !== "Enter" && e.key !== "Tab" && e.key !== " " && e.key !== "Escape" && !/^[a-z]$/.test(e.key)) return;
    e.preventDefault();
    opened = false;
    place();
    if (/^[a-z]$/.test(e.key)) {
      forget();
      press(e.key, e.timeStamp || performance.now());
    }
  }
  /** forget drops the last round's result: the next round is begun. */
  function forget() {
    shown = null;
    opened = false;
    app.speedGoalHit = false;
  }

  keys(onKey);
  function onKey(e: KeyboardEvent) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.code === "Backquote") return;
    if (full) {
      leave(e);
      return;
    }
    // Enter opens the last round's result, while the next round is not begun
    if (shown?.screen && e.key === "Enter" && !busy && !e.repeat && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      opened = true;
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      if (!busy) load();
      return;
    }
    if (e.altKey || e.metaKey || (e.ctrlKey && e.key !== "Backspace")) return;
    if (e.key === "Backspace") {
      e.preventDefault();
      if (busy) return;
      round.backspace(e.ctrlKey, e.timeStamp || performance.now());
      pause = "";
      pos = round.pos;
      typed = round.wordsTyped;
      place();
      return;
    }
    if (e.key.length !== 1 || e.repeat) return;
    if (e.key === " " || (e.target instanceof HTMLButtonElement && e.key === "Enter")) e.preventDefault();
    if (e.getModifierState?.("CapsLock")) {
      toast(T.warn.caps);
      return;
    }
    const ch = e.key;
    if (ch !== " " && !/^[a-z]$/.test(ch)) {
      if (otherLayout(ch)) toast(T.warn.layout);
      return;
    }
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      document.activeElement.blur();
    }
    if (shown) forget();
    press(ch, e.timeStamp || performance.now());
  }

  /** showClock sets the round's clocks to the time at. */
  function showClock(at: number) {
    if (round.startTime === null) return;
    // today's clock in the footer moves with the round, a second at a time
    const run = Math.floor((at - round.startTime) / 1000);
    if (run !== app.roundSeconds) app.roundSeconds = run;
    if (length.kind === "time") left = Math.max(0, Math.ceil(length.n - (at - round.startTime) / 1000));
  }

  // The clock: a time round ends when its time is up. A still moment pauses
  // a words round from its last key and takes that time out (core/pause.ts); the
  // page around the text comes back only once the typist is away, or leaves the page.
  $effect(() => {
    const timer = setInterval(() => {
      if (!round || round.startTime === null || round.lastKey === null || busy) return;
      const now = performance.now();
      // a sprint's clock runs through a still moment: it is a race against the time; leaving the page still stops it
      const p = pause === "away" ? pause : length.kind === "time" ? "" : pauseAfter(now - round.lastKey);
      if (p) {
        if (!round.paused) {
          round.pause(round.lastKey);
          showClock(round.lastKey);
        }
        if (p !== pause) pause = p;
        if (p === "away") app.focus = false;
        return;
      }
      showClock(now);
      if (length.kind === "time" && left === 0) finish();
    }, 250);
    const away = () => {
      if (round && round.startTime !== null && !busy) {
        round.pause(performance.now());
        pause = "away";
        app.focus = false;
      }
    };
    window.addEventListener("blur", away);
    return () => {
      clearInterval(timer);
      window.removeEventListener("blur", away);
    };
  });

  // A new source (another mode, kind, level or list) starts a new round, without the last one's result;
  // the mode's round kept while another mode was open (modes/kept.ts) comes back instead, paused.
  $effect(() => {
    source;
    untrack(() => {
      forget();
      if (!restore()) load();
    });
  });

  function restore(): boolean {
    const k = unstash(source);
    if (!k) return false;
    generation++;
    round = k.round;
    round.redraw(draw);
    ({ chars, marks, extras, wordOf, wordAt, spot, pos, typed, endAt, live, left } = k);
    app.liveLetters = k.letters;
    started = true;
    pause = "away"; // "your round is kept": any key goes on
    queue = Promise.resolve();
    shownWords = -1; // a round that comes back comes whole: none of its words fades in
    if (round.lastKey !== null) showClock(round.lastKey);
    place();
    return true;
  }

  // leaving the screen with a round under way keeps it for when the mode opens again, its time stopped
  $effect(() => () => {
    if (!round || round.startTime === null || round.done || busy || shown || fetching) return;
    round.pause(round.lastKey ?? performance.now());
    stash({
      source,
      round,
      chars: [...chars],
      marks: [...marks],
      extras: { ...extras },
      wordOf,
      wordAt,
      spot,
      pos,
      typed,
      endAt,
      live,
      left,
      letters: { ...app.liveLetters },
    });
  });


  // The keyboard comes and goes (alt+k): it slides and fades under the text's block (the mode's line
  // and the text, one thing). With it the block stands on the keyboard, which keeps its place at the
  // bottom on every screen; without it the block takes the
  // middle of the room the keyboard left, so the lower half of the screen is not an empty hole (a
  // phone draws no keyboard and keeps the block on top).
  // Both move on the compositor: the block by a transform from where it stood, the keyboard by
  // opacity and a transform. A leaving keyboard is out of the flow at once, so the text moves
  // with it, and stays on the page until it has faded.
  const MOVE_MS = 150;
  const kbShown = $derived(app.keyboard[source.mode]);
  let kbMounted = $state(untrack(() => app.keyboard[source.mode]));
  let section = $state<HTMLElement>();
  let kbEl = $state<HTMLElement>();
  let kbAnim: Animation | undefined;
  let stoodAt = -1;
  $effect.pre(() => {
    const show = kbShown;
    untrack(() => {
      if (section) stoodAt = section.offsetTop;
      if (show) kbMounted = true;
    });
  });
  $effect(() => {
    const show = kbShown;
    untrack(() => {
      const el = section;
      if (!el || stoodAt < 0) return; // the first drawing: nothing moves
      const dy = stoodAt - el.offsetTop;
      if (Math.abs(dy) > 1) el.animate([{ translate: `0 ${dy}px` }, { translate: "0 0" }], { duration: ms(MOVE_MS), easing: EASE });
      place(); // the text moved with the keyboard: the caret goes with it
      const k = kbEl;
      if (!k) return;
      kbAnim?.cancel();
      const away = { opacity: 0, translate: "0 16px" };
      const here = { opacity: 1, translate: "0 0" };
      kbAnim = k.animate(show ? [away, here] : [here, away], { duration: ms(show ? MOVE_MS : MOVE_MS * 0.75), easing: EASE, fill: show ? "none" : "forwards" });
      if (!show)
        kbAnim.finished.then(
          () => {
            if (!app.keyboard[source.mode]) kbMounted = false;
          },
          () => {},
        );
    });
  });

  // leaving the screen ends the focus too
  $effect(() => () => {
    app.focus = false;
  });

  $effect(() => {
    const onResize = () => {
      metrics = null; // the font size changes on a phone
      place();
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  });

  function cls(i: number, m: Mark) {
    if ((wordOf[i] ?? 0) >= shownUpTo || (endAt >= 0 && i >= endAt)) return "invisible";
    switch (m) {
      case Mark.Right:
        return "text-ink";
      case Mark.Wrong:
        return chars[i] === " " ? "bg-bad-soft" : "text-bad bg-bad-soft rounded-sm";
      case Mark.Skipped:
        return "text-muted underline decoration-bad decoration-2 underline-offset-4";
      default:
        return spot[i] ? "spot" : chars[i] === focus ? "text-muted focus" : "text-muted";
    }
  }
</script>


<!-- The text's block: the mode's line, the text, a thin line for the round and
     the live numbers, on one surface, so they read as one thing. The surface
     reaches past the column on both sides: the text keeps the column's width. -->
<!-- an opened result is a screen of its own: the round's block and the keyboard keep their room under it, unseen, so
     the next round stands where this one stood; a narrow window, which flows, gives the result their place instead -->
{#if shown && opened}<div class="py-3 md:absolute md:inset-0"><Result result={shown} /></div>{/if}
<div bind:this={section} class="relative flex flex-col gap-4 {kbShown ? 'md:mt-auto' : 'md:my-auto'} {full ? 'max-md:hidden md:invisible' : ''}" data-text-block>
{@render top?.()}
<section class="relative flex w-full flex-col gap-2.5" aria-label={T.name.text} aria-busy={busy}>
  <div
    bind:this={box}
    class="relative overflow-hidden font-mono text-[30px] leading-[1.55] tracking-[0.01em] sharp-layer [contain:layout_paint] max-md:text-[24px] {pause
      ? 'opacity-60 transition-opacity duration-140'
      : ''}"
    style:height="{lines * 1.55}em"
    style:--focus={focus ? fingerColor(focus) : undefined}
  >
    <div bind:this={textEl} class="relative" style:translate="0 {-caret.scroll}px" data-text>
      {#each chars as ch, i (i)}{#if extras[i]?.length}<span class="text-bad bg-bad-soft">{extras[i]?.join("")}</span
          >{/if}<span
          bind:this={spans[i]}
          class={cls(i, marks[i] ?? Mark.Untyped)}
          data-m={marks[i]}>{ch}</span
        >{/each}
      <span
        bind:this={caretEl}
        aria-hidden="true"
        class="caret absolute top-0 left-0 w-1 rounded-sm bg-accent-text will-change-transform"
        class:glide={app.glide}
        style:height="{caret.h}px"
        style:translate="{caret.x - 2}px 0"
        style:transform="translateY({caret.y}px)"
      ></span>
    </div>
  </div>

  <div class="h-[3px] rounded-full bg-track {full ? 'invisible' : ''}" role="img" aria-label={T.name.progress(Math.round(progress * 100))}>
    <!-- scaled, not widened: the bar moves on the compositor, nothing else is painted again -->
    <div class="h-[3px] origin-left rounded-full bg-accent" style:scale="{progress} 1"></div>
  </div>
  <!-- of one height in every mode (Learn's ring is the tallest thing in it), so the text over it stands at one height.
       On a phone the row wraps, and the live numbers, which a phone cannot move, leave room for the rest -->
  <div class="flex items-center justify-between gap-5 font-mono text-base text-dim md:h-10 max-md:flex-wrap max-md:gap-y-2 {full ? 'invisible' : ''}" aria-live="off">
    <!-- a pause or the save takes the place of what stands still meanwhile, the lead and
         the live numbers: one cell for both, so they never overlap and nothing moves -->
    <span class="grid min-w-0 items-center">
      <span class="flex items-center gap-5 transition-opacity [grid-area:1/1] max-md:flex-wrap max-md:gap-y-2 {saving || pause ? 'opacity-0' : ''}">
        {@render lead?.()}
        {#if shown && !started}
          <!-- the round just typed, where the live numbers of the next one will stand: the mode's own measure with
               its change against the round before; then the way to the whole result, or, where the line is all
               there is, the letters mistyped -->
          <span class="tick flex items-baseline gap-5 whitespace-nowrap tabular-nums max-md:flex-wrap max-md:gap-y-2" data-last-round>
            {#each shown.measures.slice(0, shown.screen ? 2 : 1) as m (m.kind)}
              {@const moved = deltaMark(m)}
              <span
                ><b class="text-lg font-semibold text-ink">{Math.round(m.value)}{m.kind === "speed" ? "" : "%"}</b>
                {m.kind === "speed" ? T.live.wpm : MEASURE[m.kind].label()}{#if moved}<span class="ml-1.5 text-sm {moved.color}">{moved.text}</span>{/if}</span
              >
            {/each}
            {#if shown.screen}
              <!-- what the round changed (a level, the goal, a mistake limit that ended it), said here too -->
              {#each shown.changes.slice(0, 1) as c (c.kind)}<span class="self-center"><Chip chip={changeChip(c)} /></span>{/each}
              <span class="flex items-center gap-2 self-center font-ui text-sm text-dim"><kbd class="kbd" aria-hidden="true">enter</kbd>{T.result.details}</span>
            {:else if shown.missed.length}
              <span data-missed><b class="mr-2 text-lg font-semibold text-bad">{shown.missed.map((c) => (c === " " ? "␣" : c)).join(" ")}</b>{T.result.mistakes}</span>
            {/if}
          </span>
        {:else}
          <span class="flex items-baseline gap-5 tabular-nums transition-opacity max-md:hidden {started ? 'opacity-100' : 'opacity-0'}">
            <span><b class="text-lg font-semibold text-ink">{live.wpm}</b> {T.live.wpm}</span>
            <span><b class="text-lg font-semibold text-ink">{live.acc}%</b> {T.live.acc}</span>
          </span>
        {/if}
      </span>
      <span class="pointer-events-none min-w-0 font-ui text-sub [grid-area:1/1]" aria-live="polite">
        {#if saving}<span class="tick block truncate">{T.save.saving}</span
          >{:else}{#key pause}{#if pause}<span class="tick block truncate">{T.pause[pause]}</span>{/if}{/key}{/if}
      </span>
    </span>
    <!-- a sprint's length is a choice until its first letter: then the same place counts its seconds down -->
    <span class="flex h-[30px] shrink-0 items-center tabular-nums" data-count>
      {#if length.kind === "time" && !started && source.seconds}
        <Picker
          label={T.kind.seconds}
          value={length.n}
          pick={source.seconds.pick}
          options={source.seconds.options.map((n) => ({ value: n, label: `${n} ${T.live.seconds}` }))}
        />
      {:else if length.kind === "time"}{started ? left : length.n} {T.live.seconds}{:else}{typed} / {length.n}{/if}
    </span>
  </div>
</section>
</div>

{#if kbMounted}<div bind:this={kbEl} class="{kbShown ? 'mt-3 max-md:mt-auto' : 'pointer-events-none absolute inset-x-0 bottom-0'} {full ? 'max-md:hidden md:invisible' : ''}">
    <Board {next} {open} {waiting} />
  </div>{/if}

<style>
  /* a weak pair the word was picked for, until it is typed */
  .spot {
    color: var(--color-accent-text);
  }
  /* the letter in focus, wherever it comes, in its finger's colour until it is typed;
     on paper a deeper shade of it, so it reads as text */
  .focus {
    color: var(--focus);
  }
  :global([data-theme="light"]) .focus {
    color: color-mix(in srgb, var(--focus) 65%, #000);
  }
  /* the caret blinks softly: lit, a slow fade almost out, back; opacity only, on the compositor */
  .caret {
    animation: blink 1.1s ease-in-out infinite;
  }
  /* a gliding caret slides along its line and is at the next letter before the next key of a fast typist; to a new
     line it steps at once, as the text does (the two move apart, hence two properties) */
  .glide {
    transition: translate 85ms var(--ease);
  }
  @keyframes blink {
    0%,
    45% {
      opacity: 1;
    }
    75% {
      opacity: 0.12;
    }
  }
</style>
