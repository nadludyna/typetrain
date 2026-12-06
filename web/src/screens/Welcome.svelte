<script lang="ts">
  // Basics: one lesson in steps, ending in Learn's first letters. The
  // keyboard and the hand stay put; only the step and its line change, and
  // each step stands on the one before: find home (F and J), rest every
  // finger, keep a rhythm on the home row, reach up and come back, type the
  // first words. The lesson is one bar on top, a segment a step: each line
  // typed shows a tick and fills a fifth of its segment, and after the fifth
  // line the next step opens by itself. The arrow keys (named in the footer)
  // go a step back or on, and a click on a segment opens that step again, so
  // you can stay on one as long as you like. The keys typed in a step keep
  // their finger's colour, so the board fills up as you go. Nothing here goes
  // into the stats.
  import { FIRST, line as freshLine, STEPS, WIDEST } from "../core/basics";
  import { deep, fingerColor, otherLayout } from "../core/keys";
  import { app, keep } from "../core/state.svelte";
  import { keys } from "../core/route.svelte";
  import { T } from "../core/texts.svelte";
  import Board from "../typing/Board.svelte";
  import { toast } from "../ui/messages.svelte";

  const PAUSE = 300; // ms the tick shows before the next line: seen, and not waited for
  const REPS = 5; // lines a step, then the next step opens

  let stage = $state(0);
  let line = $state(FIRST[0] ?? "");
  let at = $state(0);
  let miss = $state(false);
  let ticked = $state(false);
  let reps = $state(0); // lines typed through in this visit of the step
  let typed = $state(new Set<string>()); // the keys typed in this visit of the step: the keyboard lights them
  let done = $state(new Set<number>()); // the steps whose five lines were typed through in one visit
  const opened = new Set<number>([0]); // the steps whose first line was shown
  let pending: ReturnType<typeof setTimeout> | undefined;

  const finished = $derived(stage >= STEPS);
  // the hand stays on the line's last key through the tick, so it does not blink out between lines;
  // only the key to press next goes dark, as there is none
  const rest = $derived(finished ? "" : (line[at] ?? ""));
  const next = $derived(ticked ? "" : rest);
  // the letters Learn begins with, not the ones open by now: a typist far along who comes back to Basics has most of the alphabet open
  const firstLetters = $derived((app.learn?.letters ?? []).slice(0, app.learn?.start ?? 0).map((l) => l.char));
  const marker = (ch: string) => (ch === " " ? "#a3abb5" : fingerColor(ch));

  /** go opens a step (STEPS is the end): its first line the first time, a fresh one after. */
  function go(step: number) {
    clearTimeout(pending);
    ticked = false;
    miss = false;
    at = 0;
    reps = 0;
    typed = new Set();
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
    e.preventDefault(); // space is a key of the lesson, not a page scroll
    if (otherLayout(e.key)) {
      toast(T.warn.layout);
      return;
    }
    const k = e.key.toLowerCase();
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
    if (k !== " ") typed = new Set([...typed, k]);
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
  import { tip } from "../ui/tip";
</script>


<!-- the same places as a mode's screen: the lesson's road in the mode's line, the step and its line where a mode's text
     stands, the keyboard below -->
<div class="flex h-[60px] w-full flex-none items-center gap-5 max-md:h-auto">
  <!-- the lesson as one bar: a segment a step, filling a fifth with each line typed; a done one green; each opens its step -->
  <div class="flex flex-1 gap-1.5">
    {#each FIRST as _, i (i)}
      {@const shown = done.has(i) && i !== stage}
      <button
        type="button"
        class="group flex h-6 flex-1 items-center"
        aria-current={i === stage ? "step" : undefined}
        aria-label="{T.welcome.title[i]}: {T.welcome.lines(i === stage ? reps : done.has(i) ? REPS : 0, REPS)}"
        use:tip={T.welcome.title[i]}
        onclick={() => go(i)}
      >
        <span class="relative h-1.5 w-full overflow-hidden rounded-full bg-track transition-colors group-hover:bg-raised">
          <span
            class="absolute inset-0 origin-left rounded-full transition-[scale] duration-200 {shown ? 'bg-good' : 'bg-accent'}"
            style:scale="{finished || shown || i < stage ? 1 : i === stage ? reps / REPS : 0} 1"
          ></span>
        </span>
      </button>
    {/each}
  </div>
  <button type="button" class="text-sm font-semibold whitespace-nowrap text-sub hover:text-ink {finished ? 'hidden' : ''}" onclick={start}
    >{T.welcome.skip}</button
  >
</div>

<!-- the step in the middle, big: what it is, what to do, and the line it asks for -->
<!-- a container: the line's size is counted from this width -->
<section class="flex w-full flex-none flex-col items-center gap-3 text-center [container-type:inline-size]" aria-label={T.name.line}>
  {#key stage}<div class="enter flex flex-col items-center gap-1.5">
    <h1 class="text-[28px] leading-tight font-bold text-balance max-md:text-[22px]">{finished ? T.welcome.doneTitle : T.welcome.title[stage]}</h1>
    <!-- room for two lines (three on a phone), taken or not: the line to type stands at one height in every step
         and language -->
    <p class="min-h-12 max-w-[540px] text-base font-medium text-balance text-sub max-md:min-h-18">{finished ? T.welcome.doneText(firstLetters.length) : T.welcome.text[stage]}</p>
  </div>{/key}
  <!-- the line is as big as the widest line of its step lets it be in the frame, the tick beside it included: a
       letter takes 0.67 em with its spacing -->
  <div
    class="line flex h-16 w-full items-center justify-center font-mono leading-none tracking-[0.06em] max-md:h-auto max-md:min-h-16"
    style:--widest={WIDEST[stage] ?? 1}
  >
    {#if finished}
      <!-- the way into Learn, or round again -->
      <div class="flex items-center gap-6 font-ui tracking-normal max-md:flex-wrap max-md:justify-center max-md:gap-3">
        <div class="flex gap-2">
          {#each firstLetters as c (c)}
            <span
              class="grid size-11 place-items-center rounded-[10px] text-xl font-semibold text-[#f5f5f7] uppercase [text-shadow:0_1px_1px_rgb(0_0_0/.35)]"
              style:background={deep(fingerColor(c))}
              style:box-shadow="0 3px 0 color-mix(in srgb, {fingerColor(c)} 35%, #000)">{c}</span
            >
          {/each}
        </div>
        <span class="flex items-center gap-2.5"
          ><button type="button" class="primary" onclick={start}>{T.welcome.start}</button><kbd class="kbd" aria-hidden="true">enter</kbd></span
        >
        <button type="button" class="text-sm font-semibold text-sub hover:text-ink" onclick={() => go(0)}>{T.welcome.again}</button>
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

<!-- the keyboard and the hand, the same through the whole lesson -->
<Board {next} target={rest} open={typed} lesson />

<style>
  .line {
    --most: 46px;
    font-size: min(var(--most), calc((100cqw - 104px) / var(--widest) / 0.67));
  }
  @media (max-width: 767px) {
    .line {
      --most: 32px;
    }
  }
</style>
