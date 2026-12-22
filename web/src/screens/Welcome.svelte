<script lang="ts">
  // Basics: five steps from the bumps on F and J to the first words, then Learn. A step is five short lines; after the
  // fifth the next one opens. The steps are small keys in the head row, filled as their lines are typed; a click or the
  // left and right arrow keys open any of them. The line to type stands where every mode has its text, and the board
  // shows its keys. Nothing here is saved to the stats.
  import { FIRST, line as freshLine, STEPS, WIDEST } from "../core/basics";
  import { fingerColor, letterOf } from "../core/keys";
  import { app, keep } from "../core/state.svelte";
  import { keys } from "../core/route.svelte";
  import { T } from "../core/texts.svelte";
  import Caret from "../typing/Caret.svelte";
  import { board, Layer } from "../typing/board.svelte";
  import { fullCaps } from "../typing/caps";
  import Strip, { type Item } from "../ui/Strip.svelte";

  const PAUSE = 300; // ms the tick shows before the next line
  const REPS = 5; // lines in a step

  let stage = $state(0);
  let line = $state(FIRST[0] ?? "");
  let lineEl = $state<HTMLElement>();
  let shown = $state(0); // the lines shown so far
  let at = $state(0);
  let miss = $state(false);
  let ticked = $state(false);
  let reps = $state(0); // lines typed through in this visit of the step
  const keysOf = $derived(new Set(line.replace(/ /g, "")));
  let done = $state(new Set<number>()); // the steps whose five lines were typed through in one visit
  const opened = new Set<number>([0]); // the steps whose first line was shown
  let pending: ReturnType<typeof setTimeout> | undefined;

  const finished = $derived(stage >= STEPS);
  // no key is lit during the tick
  const next = $derived(finished || ticked ? "" : (line[at] ?? ""));
  // the letters Learn starts with, not all that are open: the user may come back to Basics late
  const firstLetters = $derived((app.learn?.letters ?? []).slice(0, app.learn?.start ?? 0).map((l) => l.char));
  // how far the step has come: the lines typed, and the letters of the line in front of you
  const run = $derived(finished ? 0 : (reps + (ticked ? 0 : at / line.length)) / REPS);
  // a finished step stays full; the last key is Learn
  const items = $derived<Item[]>([
    ...FIRST.map((_, i) => ({
      label: String(i + 1),
      name: `${i + 1}. ${T.welcome.title[i]}: ${T.welcome.lines(i === stage ? reps : done.has(i) ? REPS : 0, REPS)}`,
      tip: T.welcome.title[i],
      fill: i === stage ? run : done.has(i) ? 1 : 0,
      work: i === stage,
      ahead: i === stage + 1 && !done.has(i),
      closed: i !== stage && !done.has(i),
      pick: () => go(i),
    })),
    {
      label: T.nav.learn,
      name: `${T.nav.learn}. ${T.welcome.doneTitle}`,
      tip: T.welcome.doneTitle,
      fill: 0,
      work: finished,
      ahead: stage === STEPS - 1,
      closed: !finished,
      wide: 2,
      pick: () => go(STEPS),
    },
  ]);

  /** go opens a step (STEPS is the end): its first line the first time, a fresh one after. */
  function go(step: number) {
    clearTimeout(pending);
    miss = false;
    reps = 0;
    stage = step;
    if (step >= STEPS) return;
    show(opened.has(step) ? freshLine(step) : (FIRST[step] ?? ""));
    opened.add(step);
  }

  function show(text: string) {
    line = text;
    shown++;
    at = 0;
    ticked = false;
  }

  function start() {
    app.welcomed = true;
    keep("welcomed", true);
    app.go("learn");
  }

  board(Layer.screen, () => ({
    caps: fullCaps(finished ? firstLetters : keysOf),
    next,
    pulse: stage === 0 && reps === 0 && at === 0 && !finished,
  }));

  keys(onKey);
  function onKey(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return; // a shortcut, never a key of the lesson
    if (e.key === "Enter" || e.key === "ArrowRight") {
      e.preventDefault();
      if (!finished) go(stage + 1);
      else if (e.key === "Enter") start();
      return;
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (stage > 0) go(stage - 1);
      return;
    }
    if (finished || e.key.length !== 1) return;
    if (e.repeat) {
      e.preventDefault(); // a key held down types once, as on the typing screen
      return;
    }
    e.preventDefault(); // space is a key of the lesson, not a page scroll
    const k = letterOf(e).toLowerCase();
    if (ticked) {
      // a key during the tick goes on at once: the next line comes, and the key counts on it if it is its first
      onward();
      if (finished || k !== next) return;
    }
    if (k !== next) {
      miss = true;
      return;
    }
    miss = false;
    if (!at) lineEl?.scrollIntoView({ block: "nearest" }); // zoomed in far, it may be below the window's edge
    if (at + 1 < line.length) {
      at++;
      return;
    }
    // the line is done: a tick, then a fresh line of the same step, or after the fifth the next step
    ticked = true;
    reps++;
    if (reps >= REPS) done = new Set([...done, stage]);
    pending = setTimeout(onward, PAUSE);
  }

  /** onward leaves the tick: a fresh line of the same step, or after the fifth the next step. */
  function onward() {
    clearTimeout(pending);
    if (reps >= REPS) return go(stage + 1);
    show(freshLine(stage));
  }
</script>

<!-- a container: the size of the line depends on its width -->
<section class="[container-type:inline-size]" aria-label={T.name.line}>
  <div class="flex min-h-(--head-room) flex-wrap items-start justify-between gap-x-4 max-md:pb-3">
    <Strip {items} label={T.footer.steps} />
    {#if !finished}<button type="button" class="ctl -mr-1.5 flex-none rounded-md px-1.5 py-1 text-[15px] font-medium whitespace-nowrap text-sub" onclick={start}>{T.welcome.skip}</button>{/if}
  </div>
  <!-- all lines of a step have one size: the text's, or less where the longest would not fit (a letter is 0.6 em) -->
  {#if !finished}
    <div bind:this={lineEl} class="line typed relative" style:--widest={WIDEST[stage] ?? 1}>
      <Caret col={ticked ? line.length : at} line={shown} />
      {#key shown}<p class="appear relative flex w-fit" aria-label={line}>
        {#each line as ch, i (i)}
          {@const now = i === at && !ticked}
          <span
            class="whitespace-pre {i < at || ticked ? 'text-ink' : now ? (miss ? 'text-bad line-through decoration-2' : 'finger-text') : 'text-muted'}"
            style:--finger={now ? fingerColor(ch) : undefined}>{ch}</span
          >
        {/each}
        <!-- absolute, so it does not widen the line -->
        <svg
          class="absolute top-1/2 left-full ml-5 size-8 -translate-y-1/2 text-accent-text transition-opacity duration-140 {ticked ? 'opacity-100' : 'opacity-0'}"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          data-tick><path d="M5 12.5l4.5 4.5L19 7.5" /></svg
        >
      </p>{/key}
    </div>
  {/if}
  {#key stage}<div class="appear flex flex-col items-start gap-1.5 {finished ? '' : 'pt-4 short:pt-1'}">
    <h1 class="font-semibold tracking-[-0.015em] text-balance {finished ? 'text-[36px] leading-[1.1] short:text-[30px] max-md:text-[28px]' : 'text-[26px] leading-tight short:text-[20px]'}">{finished ? T.welcome.doneTitle : T.welcome.title[stage]}</h1>
    <p class="text-[17px] leading-normal font-medium text-pretty text-sub short:text-[15px] short:leading-snug">
      {finished ? T.welcome.doneText(firstLetters.length) : T.welcome.text[stage]}
    </p>
    {#if finished}
      <span class="mt-2 flex items-center gap-6 text-[15px] font-medium text-sub">
        <button type="button" class="ctl -mx-1.5 -my-1 flex items-center gap-2 rounded-md px-1.5 py-1" onclick={start}><kbd class="kbd">enter</kbd>{T.welcome.start}</button>
        <button type="button" class="ctl -mx-1.5 -my-1 rounded-md px-1.5 py-1" onclick={() => go(0)}>{T.welcome.again}</button>
      </span>
    {/if}
  </div>{/key}
</section>

<style>
  /* 52px: the tick after the line and its gap */
  .line {
    font-size: min(var(--typed-size), (100cqw - 52px) / var(--widest) / 0.64);
  }
</style>
