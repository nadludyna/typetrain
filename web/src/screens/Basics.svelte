<script lang="ts">
  // Basics: five steps from the bumps on F and J to the first words, then Learn. A step is five short lines; after the
  // fifth the next one opens. The steps are the stops of a line in the head row, with Learn at its end; a click or the left
  // and right arrow keys open any of them. Enter does nothing: it is next to the ; of the lines, and a slip of the finger
  // must not end the step. The line to type is where every mode has its text, the board shows the keys of the step, and the
  // space bar couples a car to its train for every line typed; what to do is on the label at the board's top. Nothing here
  // is saved to the stats; the browser keeps the open step and the finished ones.
  import { FIRST, line as freshLine, OPEN, progressOf, REPS, STEPS, WIDEST } from "../core/basics";
  import { fingerColor, lessonKey } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { keep, kept } from "../core/stored";
  import { keys } from "../core/route.svelte";
  import { T } from "../core/texts.svelte";
  import Caret from "../typing/Caret.svelte";
  import { board, Layer, VIEW_MS } from "../typing/boardState.svelte";
  import Card from "../modes/Card.svelte";
  import { fullCaps } from "../typing/caps";
  import Route, { type Stop } from "../ui/Route.svelte";
  import { HUE } from "../ui/hue";

  const PAUSE = 300; // ms the tick shows before the next line
  const from = progressOf(kept("basics", null));

  // the step asked for. With an arrow key hammered it runs ahead of the one on the screen, which changes twice a second
  // at most
  let picked = from.step;
  let stage = $state(from.step); // the step on the screen
  let line = $state(from.reps ? freshLine(from.step) : (FIRST[from.step] ?? ""));
  let lineEl = $state<HTMLElement>();
  let shown = $state(0); // the lines shown so far
  let at = $state(0);
  let wrong = $state(""); // the wrong key pressed last at the letter to type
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
  // what is ahead of the train is never drawn as passed, though it was on an earlier ride
  const behind = (step: number) => step < stage && done.has(step);
  const items = $derived<Stop[]>([
    ...FIRST.map((_, i) => ({
      label: T.basics.stop[i] ?? "",
      name: `${T.basics.stop[i]}. ${T.basics.step[i]} ${T.basics.lines(i === stage ? reps : behind(i) ? REPS : 0, REPS)}`,
      tip: T.basics.step[i],
      // it moves once a line: the train on the space bar goes with every letter
      way: i === stage ? reps / REPS : behind(i) ? 1 : 0,
      here: i === stage,
      done: behind(i),
      pick: () => go(i),
    })),
    { label: T.nav.learn, name: T.basics.start, here: finished, pick: start },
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
    wrong = "";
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

  $effect(() => keep("basics", { step: stage, reps: reps % REPS, done: [...done] }));
  // the end of the last step is the way to Learn: once another mode is opened from it, Basics begins at its first step
  // again. A page closed there comes back to it
  $effect(() => () => {
    if (finished) keep("basics", { step: 0, reps: 0, done: [...done] });
  });

  board(Layer.screen, () => ({
    // in the lesson an open key has its finger's colour on its side; after it these are the letters Learn begins with, and
    // none of their way is behind yet
    caps: fullCaps(finished ? firstLetters : (OPEN[stage] ?? ""), finished ? 0 : 1),
    next,
    space: finished ? undefined : { fill: run, cars: REPS, label: T.basics.lines(reps, REPS) },
    label: finished ? undefined : T.basics.step[stage],
    pulse: stage === 0 && reps === 0 && at === 0 && !finished,
  }));

  keys(onKey);
  function onKey(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return; // a shortcut, never a key of the lesson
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
    if (e.key.length !== 1 && !(e.key === "Dead" && lessonKey(e) === ";")) return;
    if (e.repeat) {
      e.preventDefault(); // a key held down types once, as on the typing screen
      return;
    }
    e.preventDefault(); // space is a key of the lesson, not a page scroll
    // the focus goes back to the lesson: a stop or a button that keeps it takes the space, and no key is lit meanwhile
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) document.activeElement.blur();
    if (picked !== stage) return; // the line on the screen is about to go
    const k = lessonKey(e);
    if (ticked) {
      // a key during the tick goes on at once: the next line comes, and the key counts on it if it is its first
      onward();
      if (finished || k !== next) return;
    }
    if (k !== next) {
      wrong = k;
      return;
    }
    wrong = "";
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
  <div class="min-h-(--head-room) max-md:pb-3 short:max-md:min-h-0 short:max-md:pb-1"><Route stops={items} label={T.page.steps} /></div>
  <!-- all lines of a step have one size: the text's, or less where the longest would not fit (a letter is 0.6 em) -->
  {#if !finished}
    <div bind:this={lineEl} class="line typed relative" style:--widest={WIDEST[stage] ?? 1}>
      <Caret col={ticked ? line.length : at} line={shown} />
      {#key shown}<p class="appear relative flex w-fit" role="img" aria-label={line}>
        {#each line as ch, i (i)}
          {@const now = i === at && !ticked}
          <span
            class="whitespace-pre {i < at || ticked ? 'text-ink' : now ? (!wrong ? 'finger-text' : ch === ' ' ? '' : 'text-bad flaw') : 'text-muted'}"
            style:--finger={now ? fingerColor(ch) : undefined}>{#if now && wrong}<span class="extra">{wrong}</span>{/if}{ch}</span
          >
        {/each}
        <!-- absolute, so it does not widen the line -->
        <svg
          class="absolute top-1/2 left-full ml-5 size-8 -translate-y-1/2 text-accent-line transition-opacity {ticked ? 'opacity-100' : 'opacity-0'}"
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
    <div class="-mt-(--head-room) short:-mt-2 short:max-md:-mt-3 phone:mt-0">
      <Card
        title={T.basics.doneTitle}
        actions={[
          { keys: ["Enter", "Escape"], chip: "enter", label: T.basics.start, hue: HUE.learn, go: start },
          { keys: ["ArrowLeft"], chip: "←", label: T.stats.back, go: () => go(STEPS - 1) },
        ]}>{#if firstLetters.length}{T.basics.doneText(firstLetters.length)}<span class="block short:hidden">{T.basics.doneKeys}</span>{:else}{T.server}{/if}</Card
      >
    </div>
  {/if}
</section>

<style>
  /* 52px: the tick after the line and its gap */
  .line {
    font-size: min(var(--text-size), round(down, (100cqw - 52px) / var(--widest), 1px) * 1.5);
  }
  /* the wrong letter stands over the one to type, not over a gap: in the middle of it, and high enough for its own tail
     (g, j, p) to end above a tall letter */
  .line :global(.extra) {
    margin-left: 0.38em;
    translate: 0 -0.35em;
  }
  /* it shrinks to fit: under 24px a letter not typed yet needs 4.5:1, as in the narrowest windows (app.css) */
  @media (max-width: 42.99em) and (prefers-contrast: no-preference) {
    .line {
      --muted: #7c7c85;
    }
    :global(:root[data-theme="light"]) .line {
      --muted: #6e6e78;
    }
  }
</style>
