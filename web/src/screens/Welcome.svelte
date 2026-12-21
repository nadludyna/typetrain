<script lang="ts">
  // Basics: one lesson in steps, ending in Learn's first letters. The board stays put; only the step and its line
  // change, and each step stands on the one before: find home (F and J), rest every finger, keep a rhythm on the home
  // row, reach up and come back, type the first words. The steps are the keys of the row over the letters: each fills
  // as its lines are typed, a fifth a line, and after the fifth line the next step opens by itself; the last key is
  // Learn. The arrow keys (named in the footer) go a step back or on, and a click on a step's key opens that step
  // again, so you can stay on one as long as you like. The board shows the step instead of a sentence: its line's keys
  // full of their fingers' colours, and in the first step the bumps on F and J pulse until the first key. Nothing here
  // goes into the stats.
  import { FIRST, line as freshLine, STEPS, WIDEST } from "../core/basics";
  import { fingerColor, letterOf, tone } from "../core/keys";
  import { app, keep } from "../core/state.svelte";
  import { keys } from "../core/route.svelte";
  import { T } from "../core/texts.svelte";
  import Board from "../typing/Board.svelte";
  import { fullCaps } from "../typing/caps";
  import Strip, { type Item } from "../ui/Strip.svelte";

  const PAUSE = 300; // ms the tick shows before the next line: seen, and not waited for
  const REPS = 5; // lines a step, then the next step opens

  let stage = $state(0);
  let line = $state(FIRST[0] ?? "");
  let at = $state(0);
  let miss = $state(false);
  let ticked = $state(false);
  let reps = $state(0); // lines typed through in this visit of the step
  const keysOf = $derived(new Set(line.replace(/ /g, ""))); // the line's keys: the keyboard lights them
  let done = $state(new Set<number>()); // the steps whose five lines were typed through in one visit
  const opened = new Set<number>([0]); // the steps whose first line was shown
  let pending: ReturnType<typeof setTimeout> | undefined;

  const finished = $derived(stage >= STEPS);
  // through the tick no key is lit: there is none to press until the next line
  const next = $derived(finished || ticked ? "" : (line[at] ?? ""));
  // the letters Learn begins with, not the ones open by now: a typist far along who comes back to Basics has most of the alphabet open
  const firstLetters = $derived((app.learn?.letters ?? []).slice(0, app.learn?.start ?? 0).map((l) => l.char));
  const marker = (ch: string) => (ch === " " ? tone() : fingerColor(ch));
  // how far the step has come: the lines typed, and the letters of the line in front of you
  const run = $derived(finished ? 0 : (reps + (ticked ? 0 : at / line.length)) / REPS);
  // a step typed through on its last visit stays full, wherever you are now; the lesson ends in Learn, the last key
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
    ticked = false;
    miss = false;
    at = 0;
    reps = 0;
    stage = step;
    if (step >= STEPS) return;
    line = opened.has(step) ? freshLine(step) : (FIRST[step] ?? "");
    opened.add(step);
  }

  function start() {
    app.welcomed = true;
    keep("welcomed", true);
    app.go("learn");
  }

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
    ticked = false;
    at = 0;
    line = freshLine(stage);
  }
</script>

<!-- the step, in the text's place and on its left edge: its name, how to do it, and the line it asks for, big. A window
     too short for the sentence keeps the name and the line -->
<!-- a container: the line's size is counted from this width -->
<section class="flex h-(--text-room) w-full flex-none flex-col justify-between pt-5 short:pt-1 [container-type:inline-size] phone:h-auto phone:gap-6" aria-label={T.name.line}>
  {#key stage}<div class="enter flex flex-col gap-2">
    <h1 class="text-[36px] leading-[1.1] font-semibold tracking-[-0.02em] text-balance short:text-[28px] max-md:text-[26px]">{finished ? T.welcome.doneTitle : T.welcome.title[stage]}</h1>
    <p class="max-w-[720px] text-[17px] leading-normal font-medium text-pretty text-sub tiny:sr-only">
      {finished ? T.welcome.doneText(firstLetters.length) : T.welcome.text[stage]}
    </p>
  </div>{/key}
  <!-- the line is as big as the widest line of its step lets it be in the column, the tick beside it included: a
       letter takes 0.67 em with its spacing -->
  <div class="line flex items-end font-mono leading-none tracking-[0.06em]" style:--widest={WIDEST[stage] ?? 1}>
    {#if finished}
      <!-- the way into Learn, or round again: the key to go on is a button too, for a mouse -->
      <span class="flex items-center gap-6 font-ui text-[15px] font-medium tracking-normal text-sub">
        <button type="button" class="ctl -mx-1.5 -my-1 flex items-center gap-2 rounded-md px-1.5 py-1" onclick={start}><kbd class="kbd">enter</kbd>{T.welcome.start}</button>
        <button type="button" class="ctl -mx-1.5 -my-1 rounded-md px-1.5 py-1" onclick={() => go(0)}>{T.welcome.again}</button>
      </span>
    {:else}
      {#key line}<p class="tick relative flex items-center pb-[0.22em]" aria-label={line}>
        {#each line as ch, i (i)}
          {@const now = i === at && !ticked}
          <span
            class="relative whitespace-pre {i < at || ticked ? 'text-ink' : now ? 'finger-text now' : 'text-muted'} {now && miss ? 'rounded bg-bad-soft' : ''}"
            style:--finger={now ? (miss ? "var(--bad)" : marker(ch)) : undefined}>{ch}</span
          >
        {/each}
        <!-- beside the line, out of its width; drawn, as no font of the page has a tick -->
        <svg
          class="absolute left-full ml-5 size-8 text-accent-text transition-opacity duration-140 {ticked ? 'opacity-100' : 'opacity-0'}"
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
    {/if}
  </div>
</section>

{#snippet steps()}
  <Strip {items} label={T.footer.steps}>
    {#snippet aside()}{#if !finished}<button type="button" class="ctl -mr-1.5 rounded-md px-1.5 py-1 text-[15px] font-medium whitespace-nowrap text-sub" onclick={start}>{T.welcome.skip}</button>{/if}{/snippet}
  </Strip>
{/snippet}

<Board row={steps} {next} caps={fullCaps(finished ? firstLetters : keysOf)} pulse={stage === 0 && reps === 0 && at === 0 && !finished} />

<style>
  .line {
    --most: 72px;
    font-size: min(var(--most), calc((100cqw - 60px) / var(--widest) / 0.67));
  }
  /* the letter to type: the bar of the text under it */
  .now::after {
    content: "";
    position: absolute;
    right: 0.06em;
    bottom: -0.2em;
    left: 0;
    height: 0.1em;
    border-radius: 1em;
    background: var(--finger);
  }
  @media (max-height: 43.74em) {
    .line {
      --most: 52px;
    }
  }
  @media (max-width: 767px) {
    .line {
      --most: 32px;
    }
  }
</style>
