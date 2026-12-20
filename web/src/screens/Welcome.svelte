<script lang="ts">
  // Basics: one lesson in steps, ending in Learn's first letters. The
  // keyboard stays put; only the step and its line change, and
  // each step stands on the one before: find home (F and J), rest every
  // finger, keep a rhythm on the home row, reach up and come back, type the
  // first words. The lesson is the rail on top, a station a step and the last
  // one Learn: each letter typed runs the rail on toward the next station, a
  // line a fifth of the way, and after the fifth line the next step opens by
  // itself. The arrow keys
  // (named in the footer) go a step back or on, and a click on a station opens
  // that step again, so you can stay on one as long as you like. The keyboard
  // shows the step instead of a sentence: its line's keys in their fingers'
  // colours from the start, and in the first step the bumps on F and J pulse
  // until the first key. The step's sentence goes to a screen reader. Nothing
  // here goes into the stats.
  import { FIRST, line as freshLine, STEPS, WIDEST } from "../core/basics";
  import { fingerColor, letterOf, tone } from "../core/keys";
  import { app, keep } from "../core/state.svelte";
  import { keys } from "../core/route.svelte";
  import { T } from "../core/texts.svelte";
  import Board from "../typing/Board.svelte";
  import Rail from "../ui/Rail.svelte";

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
  // a step typed through on its last visit stays green, wherever you are now
  // the lesson ends in Learn: the last station, so the last step has a way to go too
  const stations = $derived([
    ...FIRST.map((_, i) => ({
      label: String(i + 1),
      name: `${i + 1}. ${T.welcome.title[i]}: ${T.welcome.lines(i === stage ? reps : done.has(i) ? REPS : 0, REPS)}`,
      tip: T.welcome.title[i],
      typed: done.has(i) && i !== stage,
      pick: () => go(i),
    })),
    { label: T.nav.learn, name: `${T.nav.learn}. ${T.welcome.doneTitle}`, tip: T.welcome.doneTitle, pick: () => go(STEPS) },
  ]);
  // how far toward the next station: the lines typed, and the letters of the line in front of you
  const run = $derived(finished ? 0 : (reps + (ticked ? 0 : at / line.length)) / REPS);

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

<!-- the step, in the middle of the text's room: where a mode's count and text stand. A window too short for the step
     (a laptop at 200 %) has it start at the room's top and run on into the gap over the keyboard, never into the
     header: the keyboard stays where it stands -->
<div class="flex w-full flex-none flex-col justify-center-safe h-(--text-room) phone:h-auto">
<!-- the step, big: what it is and the line it asks for -->
<!-- a container: the line's size is counted from this width -->
<section class="flex w-full flex-col items-center justify-center gap-3 text-center [container-type:inline-size] tiny:gap-1" aria-label={T.name.line}>
  {#key stage}<div class="enter flex flex-col items-center gap-1.5">
    <h1 class="text-[30px] leading-tight font-semibold tracking-[-0.01em] text-balance max-md:text-[22px] tiny:text-[24px]">{finished ? T.welcome.doneTitle : T.welcome.title[stage]}</h1>
    <!-- how to do the step, or at the end what comes next: two lines kept for it, so a shorter one moves no line -->
    <!-- a tiny window keeps the step's name and its line: how to do it goes to a screen reader alone there -->
    <p class="min-h-[2lh] max-w-[540px] text-base font-medium text-balance text-sub short:min-h-0 tiny:sr-only">
      {finished ? T.welcome.doneText(firstLetters.length) : T.welcome.text[stage]}
    </p>
  </div>{/key}
  <!-- the line is as big as the widest line of its step lets it be in the frame, the tick beside it included: a
       letter takes 0.67 em with its spacing -->
  <div
    class="line flex h-20 w-full items-center short:h-12 tiny:h-10 justify-center font-mono leading-none tracking-[0.06em] max-md:h-auto max-md:min-h-16"
    style:--widest={WIDEST[stage] ?? 1}
  >
    {#if finished}
      <!-- the way into Learn, or round again -->
      <div class="flex items-center gap-6 font-ui tracking-normal max-md:flex-wrap max-md:justify-center max-md:gap-3">
        <span class="flex gap-3 font-mono text-[34px] font-semibold">
          {#each firstLetters as c (c)}<b class="finger-text" style:--finger={fingerColor(c)}>{c}</b>{/each}
        </span>
        <!-- the key to go on is a button too, for a mouse -->
        <span class="flex items-center gap-6 font-mono text-[13px] font-medium text-sub">
          <button type="button" class="ctl -mx-1.5 -my-1 rounded-md flex items-center gap-1.5 px-1.5 py-1" onclick={start}><kbd class="kbd">enter</kbd>{T.welcome.start}</button>
          <button type="button" class="ctl -mx-1.5 -my-1 rounded-md px-1.5 py-1" onclick={() => go(0)}>{T.welcome.again}</button>
        </span>
      </div>
    {:else}
      <!-- the next letter's mark stands under the letter's box, a gap under it, clear of the tail of a g or a j:
           the first shadow, in the page's colour, is that gap -->
      {#key line}<p class="tick relative flex items-center" aria-label={line}>
        {#each line as ch, i (i)}
          {@const now = i === at && !ticked}
          <span
            class="rounded whitespace-pre {i < at || ticked ? 'text-ink' : now ? 'finger-text' : 'text-muted'} {now && miss ? 'bg-bad-soft' : ''}"
            style:--finger={now ? (miss ? "var(--bad)" : marker(ch)) : undefined}
            style:box-shadow={now ? `0 0.1em 0 var(--paper), 0 calc(0.1em + 5px) 0 ${miss ? "var(--bad)" : marker(ch)}` : undefined}
            >{ch}</span
          >
        {/each}
        <!-- beside the line, out of its width: the line stays centred with the tick or without it; drawn, as no font of
             the page has a tick -->
        <svg
          class="absolute left-full ml-5 size-8 text-good transition-opacity duration-140 {ticked ? 'opacity-100' : 'opacity-0'}"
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
</div>

<!-- the same places as a mode's screen: the step and its line where a mode's text stands, the lesson's rail under
     it, where a mode's rail stands, and the keyboard under that. In from the edges by half the last station's word, which
     stands centred over the rail's end -->
{#snippet steps()}
<div class="w-full flex-none px-8">
  <!-- a dot on the rail for each line of the step but the last, which is the next station: the five lines to see -->
  <Rail {stations} here={stage} {run} rounds={finished ? 0 : REPS} label={T.footer.steps}>
    {#snippet aside()}{#if !finished}<button type="button" class="ctl -mx-1.5 -my-1 rounded-md px-1.5 py-1" onclick={start}>{T.welcome.skip}</button>{/if}{/snippet}
  </Rail>
</div>
{/snippet}

<!-- the keyboard, the same through the whole lesson -->
<Board below={steps} {next} open={finished ? new Set(firstLetters) : keysOf} pulse={stage === 0 && reps === 0 && at === 0 && !finished} />

<style>
  .line {
    --most: 64px;
    font-size: min(var(--most), calc((100cqw - 104px) / var(--widest) / 0.67));
  }
  /* a short window keeps the line a size smaller, and the keyboard on the screen */
  @media (max-height: 43.74em) {
    .line {
      --most: 48px;
    }
  }
  @media (max-width: 767px) {
    .line {
      --most: 32px;
    }
  }
</style>
