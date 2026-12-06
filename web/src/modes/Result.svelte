<script lang="ts">
  // A Learn or Reinforce round's result: a screen of its own, in the place of
  // the round. At the top the mode's own measure, big, with its change against
  // the round before; beside it what the mode is for, as a ring: in Learn the
  // letter the round leaned on, filling to its mark, in Reinforce the speed
  // against the goal. Under them the round as a line, a point a word, with a
  // scale, the mistakes and the slowest words marked and named; a point
  // pointed at shows its word. Then the round's other numbers in one row, and
  // the way on. The next round's first letter also takes the result away.
  import type { WordSpeed } from "../core/round";
  import { T } from "../core/texts.svelte";
  import { tip as about } from "../ui/tip";
  import { roundChart } from "./chart";
  import Chip from "./Chip.svelte";
  import { learnTarget } from "./learn";
  import { bestChip, changeChip, deltaMark, MEASURE, pairMark } from "./look";
  import type { RoundResult } from "./result";

  let { result }: { result: RoundResult } = $props();

  const main = $derived(result.measures[0]);
  const others = $derived(result.measures.slice(1));
  const change = $derived(main && deltaMark(main));
  const record = $derived(main && bestChip(main));
  const missed = $derived(result.words.filter((w) => w.acc < 100).length);
  const seconds = $derived(Math.round(result.words.reduce((sum, w) => sum + w.ms, 0) / 1000));
  const clock = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;

  // the ring: how full, where its mark stands, and what is written in it and beside it; green once the mark is reached
  const ring = $derived.by(() => {
    if (!main) return null;
    if (main.kind === "accuracy") {
      const t = learnTarget();
      if (!t) return null;
      const reached = t.letter.level >= t.line;
      return {
        share: Math.min(1, t.letter.level / 100),
        mark: t.line / 100,
        reached,
        big: t.letter.char,
        small: `${Math.round(t.letter.level)}%`,
        note: T.letter.toUnlock(t.line),
        done: T.result.markReached,
      };
    }
    if (main.mark === undefined) return null;
    const full = main.mark * RING_ROOM;
    return {
      share: Math.min(1, main.value / full),
      mark: main.mark / full,
      reached: main.value >= main.mark,
      big: String(main.mark),
      small: T.live.wpm,
      note: T.goal.label,
      done: T.result.goalReached,
    };
  });
  // the speed goal stands at four fifths of the ring: a round over it still has room to show by how much
  const RING_ROOM = 1.25;
  const R = 42;
  const C = 2 * Math.PI * R;
  // a point on the ring, r from its centre (the svg is turned a quarter back, so 0 is at the top)
  const spoke = (share: number, r: number) => ({ x: 50 + r * Math.cos(share * 2 * Math.PI), y: 50 + r * Math.sin(share * 2 * Math.PI) });

  // the line's field, in the frame's own px: the svg keeps these proportions at any width
  const W = 850;
  const H = 150;
  const chart = $derived(roundChart(result.words, W, H, main?.kind === "speed" ? main.mark : undefined));

  // the word pointed at, over its point
  let shown = $state<{ w: WordSpeed; x: number; y: number } | null>(null);
</script>

{#snippet number(label: string, value: string, unit = "", tone = "text-ink")}
  <span class="flex flex-col gap-1.5">
    <span class="caption text-xs text-dim">{label}</span>
    <b class="flex h-[30px] items-baseline font-mono text-3xl leading-[30px] font-semibold tabular-nums max-md:text-2xl {tone}">{value}{#if unit}<span class="ml-1 text-base text-sub">{unit}</span>{/if}</b>
  </span>
{/snippet}

<!-- a round too short for a line (ended at its first mistake) gathers in the middle instead of leaving the line's room empty -->
<section class="flex h-full w-full flex-col font-ui max-md:gap-8 {chart ? 'justify-between' : 'justify-center gap-14'}" aria-label={T.name.result}>
  <div class="enter flex items-center justify-between gap-6 max-md:flex-col max-md:items-start">
    {#if main}
      <!-- the number, and beside it its name over its unit and its change: the three read as one sign -->
      <div class="flex items-stretch gap-4">
        <b class="font-mono text-[104px] leading-[0.8] font-semibold whitespace-nowrap text-ink tabular-nums max-md:text-7xl">{Math.round(main.value)}</b>
        <span class="flex flex-col justify-between whitespace-nowrap">
          <span class="caption text-xs text-dim">{MEASURE[main.kind].label()}</span>
          <span class="flex items-baseline gap-3 font-mono leading-none font-semibold"
            ><span class="text-3xl text-sub max-md:text-xl">{MEASURE[main.kind].unit()}</span>{#if change}<span class="text-2xl max-md:text-lg {change.color}" use:about={T.result.against}
                >{change.text}</span
              >{/if}</span
          >
        </span>
      </div>
    {/if}
    <div class="flex items-center gap-5 max-md:flex-row-reverse">
      <div class="flex flex-col items-end gap-1.5 max-md:items-start">
        {#if record}<Chip chip={record} />{/if}
        {#each result.changes as c (c.kind)}<Chip chip={changeChip(c)} />{/each}
        {#if result.tired}<span class="max-w-[260px] text-right text-sm font-medium text-sub max-md:text-left">{T.tired}</span>{/if}
        {#if ring}
          {#if ring.reached}<span class="text-sm font-semibold text-good-text"><span role="img" aria-label={ring.done}>✓</span> {ring.done}</span>{:else}<span class="text-sm text-sub"
              >{ring.note}</span
            >{/if}
        {/if}
      </div>
      {#if ring}
        <span class="relative grid size-28 flex-none place-items-center" aria-hidden="true">
          <svg viewBox="0 0 100 100" class="absolute inset-0 -rotate-90">
            <circle cx="50" cy="50" r={R} fill="none" stroke="var(--track)" stroke-width="6" />
            {#if ring.share > 0}<circle
              cx="50"
              cy="50"
              r={R}
              fill="none"
              stroke={ring.reached ? "var(--color-good)" : "var(--accent-text)"}
              stroke-width="6"
              stroke-linecap="round"
              stroke-dasharray="{ring.share * C} {C}"
            />{/if}
            <line
              x1={spoke(ring.mark, R - 7).x}
              y1={spoke(ring.mark, R - 7).y}
              x2={spoke(ring.mark, R + 7).x}
              y2={spoke(ring.mark, R + 7).y}
              stroke="var(--ink)"
              stroke-width="2.5"
              stroke-linecap="round"
            />
          </svg>
          <span class="flex flex-col items-center leading-none">
            <b class="font-mono text-4xl font-semibold text-ink uppercase">{ring.big}</b>
            <span class="mt-1 font-mono text-sm text-sub">{ring.small}</span>
          </span>
        </span>
      {/if}
    </div>
  </div>

  {#if chart}
    <div class="enter flex flex-col gap-2 [animation-delay:60ms]">
      <!-- in a narrow window the legend goes under the name, whole, instead of breaking both -->
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span class="caption text-xs whitespace-nowrap text-dim">{T.result.byWord}</span>
        <span class="flex items-center gap-5 text-xs whitespace-nowrap text-sub">
          {#if missed}<span class="flex items-center gap-1.5"><span class="size-2 rounded-full bg-bad"></span>{T.result.mistake}</span>{/if}
          <span class="flex items-center gap-1.5"><span class="size-2 rounded-full bg-ink"></span>{T.result.slowest}</span>
          {#if chart.goal !== null}<span class="flex items-center gap-1.5"><span class="w-4 border-t border-dashed border-dim"></span><span class="lowercase">{T.goal.label}</span></span>{/if}
        </span>
      </div>
      <div class="grid grid-cols-[32px_1fr] gap-x-3">
        <div class="relative font-mono text-xs text-dim" aria-hidden="true">
          {#each chart.ticks as t (t.value)}<span class="absolute right-0 -translate-y-1/2 leading-none" style:top="{(t.y / H) * 100}%">{t.value}</span>{/each}
        </div>
        <div class="relative" style:aspect-ratio="{W} / {H}">
          <svg viewBox="0 0 {W} {H}" class="absolute inset-0 size-full overflow-visible" aria-hidden="true">
            <defs
              ><linearGradient id="round-line" x1="0" y1="0" x2="0" y2="1"
                ><stop offset="0" stop-color="var(--accent-text)" stop-opacity="0.2" /><stop offset="1" stop-color="var(--accent-text)" stop-opacity="0" /></linearGradient
              ></defs
            >
            {#each chart.ticks as t (t.value)}<line x1="0" x2={W} y1={t.y} y2={t.y} stroke="var(--line)" />{/each}
            {#if chart.goal !== null}<line x1="0" x2={W} y1={chart.goal} y2={chart.goal} stroke="var(--dim)" stroke-dasharray="3 5" />{/if}
            <g class="rise">
              <path d={chart.area} fill="url(#round-line)" />
              <path d={chart.line} fill="none" stroke="var(--accent-text)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
            </g>
          </svg>
          <!-- a narrow window has nothing to point with: its marks are small enough to stay inside the field at its ends -->
          {#each chart.points as p (p.x)}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <span
              class="absolute grid size-4 -translate-x-1/2 -translate-y-1/2 cursor-default place-items-center max-md:size-1.5"
              style:left="{(p.x / W) * 100}%"
              style:top="{(p.y / H) * 100}%"
              onmouseenter={() => (shown = { w: p.word, x: (p.x / W) * 100, y: (p.y / H) * 100 })}
              onmouseleave={() => (shown = null)}
              >{#if p.word.acc < 100}<span class="size-2.5 rounded-full bg-bad max-md:size-1.5"></span>{:else if p.slow}<span class="size-2 rounded-full bg-ink max-md:size-1.5"></span>{/if}</span
            >
          {/each}
          {#if shown}
            <span
              class="pointer-events-none absolute z-10 flex -translate-x-1/2 -translate-y-full gap-4 rounded-lg border border-line bg-raised px-3 py-2 font-mono text-sm whitespace-nowrap shadow-[0_8px_24px_rgb(0_0_0/.45)]"
              style:left="{shown.x}%"
              style:top="calc({shown.y}% - 10px)"
              role="tooltip"
            >
              <b class="text-ink">{shown.w.word}</b>
              <span><b class="text-ink">{shown.w.wpm ?? "–"}</b> <span class="text-sub">{T.live.wpm}</span></span>
              <b class={shown.w.acc < 100 ? "text-bad" : "text-good-text"}>{shown.w.acc}%</b>
              <span><b class="text-ink">{(shown.w.ms / 1000).toFixed(2)}</b> <span class="text-sub">{T.live.seconds}</span></span>
            </span>
          {/if}
        </div>
        <!-- the slowest words, each under its point with its speed; at an edge a name keeps inside the line's width -->
        <div class="relative col-start-2 mt-2 h-4 font-mono text-[13px] leading-none max-md:hidden">
          {#each chart.points.filter((p) => p.named) as p (p.x)}
            <span
              class="absolute whitespace-nowrap {p.x < 60 ? '' : p.x > W - 60 ? '-translate-x-full' : '-translate-x-1/2'}"
              style:left="{(p.x / W) * 100}%"><b class="font-semibold text-ink">{p.word.word}</b> <span class="text-sub">{p.wpm}</span></span
            >
          {/each}
        </div>
      </div>
    </div>
  {/if}

  <div class="enter flex items-end justify-between gap-x-6 gap-y-5 [animation-delay:120ms] max-md:flex-wrap">
    {#each others as m (m.kind)}{@render number(MEASURE[m.kind].label(), String(Math.round(m.value)), MEASURE[m.kind].unit())}{/each}
    {@render number(T.result.mistakes, String(missed), "", missed ? "text-bad" : "text-ink")}
    {@render number(T.result.time, clock(seconds))}
    <!-- the weak pairs the round typed: each with its change against its time before -->
    {#if result.pairs.length}
      <span class="flex flex-col gap-1.5" use:about={T.result.against}>
        <span class="caption text-xs text-dim">{T.result.pairs}</span>
        <span class="flex h-[30px] items-end gap-4">
          {#each result.pairs as p (p.pair)}
            {@const moved = pairMark(p)}
            <span class="flex items-baseline gap-1.5"
              ><b class="rounded-md bg-raised px-2 py-0.5 font-mono text-lg leading-6 text-ink">{p.pair}</b><span class="font-mono text-sm text-sub tabular-nums"
                >{Math.round(p.now)}</span
              >{#if moved}<span class="font-mono text-sm font-semibold {moved.color}">{moved.text}</span>{/if}</span
            >
          {/each}
        </span>
      </span>
    {/if}
  </div>

  <span class="flex h-8 items-center justify-center gap-1.5 text-sm font-medium text-sub" data-next><kbd class="kbd">tab</kbd>{T.result.next}</span>
</section>

<style>
  /* the line grows up from its floor as the result comes: transform and opacity only */
  .rise {
    transform-origin: 0 100%;
    transform-box: fill-box;
    animation: rise 420ms var(--ease) backwards;
  }
  @keyframes rise {
    from {
      transform: scaleY(0.2);
      opacity: 0;
    }
  }
</style>
