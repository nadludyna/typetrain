<script lang="ts">
  // Basics: five steps from the bumps on F and J to the first words, then Learn. A step is five short lines; after the
  // fifth the next one opens. The steps are small keys in the head row, full once their lines are typed; a click or the
  // left and right arrow keys open any of them, Esc goes on to Learn. Enter does nothing: it is next to the ; of the
  // lines, and a slip of the finger must not end the step. The line to type is where every mode has its text,
  // the board shows the keys of the step with the names of their fingers, and the space bar counts the lines. Nothing
  // here is saved to the stats; the browser keeps the open step and the finished ones.
  import { FIRST, line as freshLine, OPEN, progressOf, REPS, STEPS, WIDEST } from "../core/basics";
  import { fingerColor, letterOf } from "../core/keys";
  import { app, keep } from "../core/state.svelte";
  import { kept } from "../core/stored";
  import { keys } from "../core/route.svelte";
  import { T } from "../core/texts.svelte";
  import Caret from "../typing/Caret.svelte";
  import { board, Layer, VIEW_MS } from "../typing/boardState.svelte";
  import Card from "../modes/Card.svelte";
  import { fullCaps } from "../typing/caps";
  import Strip, { type Item } from "../ui/Strip.svelte";

  const PAUSE = 300; // ms the tick shows before the next line
  const from = progressOf(kept("basics", null));

  // the step asked for. With an arrow key hammered it runs ahead of the one on the screen, which changes twice a second
  // at most, and the ring with it
  let picked = from.step;
  let stage = $state(from.step); // the step on the screen
  let line = $state(from.reps ? freshLine(from.step) : (FIRST[from.step] ?? ""));
  let lineEl = $state<HTMLElement>();
  let shown = $state(0); // the lines shown so far
  let at = $state(0);
  let miss = $state(false);
  let ticked = $state(false);
  let reps = $state(from.reps); // lines typed through since the step was opened
  let done = $state(new Set(from.done)); // the steps whose lines were typed through one after another
  const opened = new Set([from.step]); // the steps whose first line was shown
  let pending: ReturnType<typeof setTimeout> | undefined; // the end of the tick, or a step that waits for its turn
  let openedAt = Number.NEGATIVE_INFINITY;

  const finished = $derived(stage >= STEPS);
  // no key is lit during the tick
  const next = $derived(finished || ticked ? "" : (line[at] ?? ""));
  // the letters Learn starts with, not all that are open: the user may come back to Basics late
  const firstLetters = $derived((app.learn?.letters ?? []).slice(0, app.learn?.start ?? 0).map((l) => l.char));
  // how far the step has come: its lines typed, and the letters of the line on the screen
  const run = $derived((reps + (ticked ? 0 : at / line.length)) / REPS);
  // a finished step stays full; the last key is Learn
  const items = $derived<Item[]>([
    ...FIRST.map((_, i) => ({
      label: String(i + 1),
      name: `${i + 1}. ${T.welcome.step[i]} ${T.welcome.lines(i === stage ? reps : done.has(i) ? REPS : 0, REPS)}`,
      // the open step's sentence is on the screen
      tip: i === stage ? undefined : { text: T.welcome.step[i], keys: { [stage - 1]: "←", [stage + 1]: "→" }[i] ?? "" },
      fill: done.has(i) ? 1 : 0,
      work: i === stage,
      ahead: i === stage + 1 && !done.has(i),
      closed: i !== stage && !done.has(i),
      pick: () => go(i),
    })),
    {
      label: T.nav.learn,
      name: finished ? T.welcome.start : T.welcome.skip,
      tip: finished ? undefined : { text: T.welcome.skip, keys: "esc" },
      fill: 0,
      work: finished,
      ahead: stage === STEPS - 1,
      closed: !finished,
      wide: 2,
      pick: start,
    },
  ]);

  /** go picks a step (STEPS is the end) and opens it, at once or VIEW_MS after the one before. */
  function go(step: number) {
    picked = Math.min(step, STEPS);
    clearTimeout(pending);
    const wait = openedAt + VIEW_MS - performance.now();
    if (wait > 0) pending = setTimeout(open, wait);
    else open();
  }

  /** open shows the picked step: its first line the first time, a fresh one after. */
  function open() {
    const step = picked;
    openedAt = performance.now();
    ticked = false;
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
    app.go("learn");
  }

  // the end of the last step is the way to Learn, so the next visit starts at the first one
  $effect(() => keep("basics", { step: finished ? 0 : stage, reps: finished ? 0 : reps % REPS, done: [...done] }));

  board(Layer.screen, () => ({
    // empty: in the lesson the lit key is the only bright one, and after it these are the letters Learn begins with
    caps: fullCaps(finished ? firstLetters : (OPEN[stage] ?? ""), 0),
    named: !finished,
    next,
    space: finished ? undefined : { fill: run, label: `${reps} / ${REPS}`, tip: T.welcome.lines(reps, REPS) },
    pulse: stage === 0 && reps === 0 && at === 0 && !finished,
  }));

  keys(onKey);
  function onKey(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return; // a shortcut, never a key of the lesson
    if (e.key === "Escape") {
      e.preventDefault();
      if (!e.repeat) start();
      return;
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      if (!e.repeat) go(picked + 1);
      return;
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (picked > 0 && !e.repeat) go(picked - 1);
      return;
    }
    if (e.key.length !== 1) return;
    if (e.repeat) {
      e.preventDefault(); // a key held down types once, as on the typing screen
      return;
    }
    e.preventDefault(); // space is a key of the lesson, not a page scroll
    if (picked !== stage) return; // the line on the screen is about to go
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
  <div class="min-h-(--head-room) max-md:pb-3 short:max-md:min-h-0"><Strip {items} label={T.page.steps} /></div>
  <!-- all lines of a step have one size: the text's, or less where the longest would not fit (a letter is 0.6 em) -->
  {#if !finished}
    <div bind:this={lineEl} class="line typed relative" style:--widest={WIDEST[stage] ?? 1}>
      <Caret col={ticked ? line.length : at} line={shown} />
      {#key shown}<p class="appear relative flex w-fit" role="img" aria-label={line}>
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
  {#if finished}
    <!-- the steps are in the card's own empty head row -->
    <div class="-mt-(--head-room) short:mt-0 short:max-md:-mt-4 phone:mt-0">
      <Card
        title={T.welcome.doneTitle}
        actions={[
          { keys: ["Enter", "Escape"], chip: "enter", label: T.welcome.start, go: start },
          { keys: ["ArrowLeft"], chip: "←", label: T.stats.back, go: () => go(STEPS - 1) },
        ]}>{firstLetters.length ? T.welcome.doneText(firstLetters.length) : T.server}</Card
      >
    </div>
  {:else}
    {#key stage}<h2 class="note appear text-ink text-pretty">{T.welcome.step[stage]}</h2>{/key}
  {/if}
</section>

<style>
  /* 52px: the tick after the line and its gap */
  .line {
    font-size: min(var(--text-size), (100cqw - 52px) / var(--widest) / 0.64);
  }
</style>
