<script lang="ts">
  // A Learn or Reinforce round's result: a screen of its own, in the place of
  // the round, one block as the stats are. At the top the round's numbers in one
  // row at the stats' size, the mode's own measure first in the accent, each
  // with its change against the round before; under them, as words, what the
  // round reached (the mark, the goal, a best) and changed. Then the round as a
  // line, a point a word, the mistakes and the slowest words marked and named; a
  // point pointed at shows its word. At the foot what the round did to the
  // letters (Learn) or the weak pairs (Reinforce), and the way on: tab, the only
  // key that takes the result away.
  import { fingerColor } from "../core/keys";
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

  // what the round reached, said as words: Learn's letter at its mark, Reinforce's speed at its goal
  const reached = $derived.by(() => {
    if (!main) return "";
    if (main.kind === "accuracy") {
      const t = learnTarget();
      return t && t.letter.level >= t.line ? T.result.markReached : "";
    }
    return main.mark !== undefined && main.value >= main.mark ? T.result.goalReached : "";
  });

  // the line's field, in the frame's own px: the svg keeps these proportions at any width
  const W = 850;
  const H = 150;
  const chart = $derived(roundChart(result.words, W, H, main?.kind === "speed" ? main.mark : undefined));

  // the word pointed at, over its point
  let shown = $state<{ w: WordSpeed; x: number; y: number } | null>(null);
</script>

{#snippet number(label: string, value: string, unit = "", tone = "text-ink", moved: { text: string; color: string } | null = null)}
  <!-- every number at the stats' size, its unit and its change beside it, its name under it -->
  <span class="flex flex-col gap-1.5">
    <b class="font-mono text-[52px] leading-none font-semibold tracking-[-0.03em] whitespace-nowrap tabular-nums max-md:text-[40px] {tone}"
      >{value}{#if unit}<small class="ml-1 text-lg font-medium tracking-normal text-sub">{unit}</small>{/if}{#if moved}<span
          class="ml-2 text-base font-semibold tracking-normal {moved.color}"
          use:about={T.result.against}>{moved.text}</span
        >{/if}</b
    >
    <span class="font-mono text-[13px] font-medium whitespace-nowrap text-sub lowercase">{label}</span>
  </span>
{/snippet}

<!-- one block in the middle of the room, as the stats are: the round's numbers in one row, the round as a line under
     them, then what it did to the letters (Learn) or to the weak pairs (Reinforce) and the way on -->
<section class="flex h-full w-full flex-col justify-center gap-12 font-ui max-md:justify-start max-md:gap-9" aria-label={T.name.result}>
  <div class="enter flex flex-col gap-5">
    <div class="flex flex-wrap items-end gap-x-12 gap-y-6 max-md:gap-x-8" data-numbers>
      {#if main}{@render number(MEASURE[main.kind].label(), String(Math.round(main.value)), MEASURE[main.kind].unit(), "text-accent-text", change)}{/if}
      {#each others as m (m.kind)}{@render number(MEASURE[m.kind].label(), String(Math.round(m.value)), MEASURE[m.kind].unit(), "text-ink", deltaMark(m))}{/each}
      {@render number(T.result.mistakes, String(missed), "", missed ? "text-bad" : "text-ink")}
      {@render number(T.result.time, clock(seconds))}
    </div>
    <!-- what the round reached and changed, as words in their colours, in one line under the numbers -->
    {#if reached || record || result.changes.length || result.tired}
      <div class="flex flex-wrap items-baseline gap-x-6 gap-y-1.5">
        {#if reached}<span class="font-mono text-sm font-semibold text-good-text"><span aria-hidden="true">✓ </span>{reached}</span>{/if}
        {#if record}<Chip chip={record} />{/if}
        {#each result.changes as c (c.kind)}<Chip chip={changeChip(c)} />{/each}
        {#if result.tired}<span class="text-sm font-medium text-sub">{T.tired}</span>{/if}
      </div>
    {/if}
  </div>

  {#if chart}
    <div class="enter flex flex-col gap-2 [animation-delay:60ms]">
      <!-- in a narrow window the legend goes under the name, whole, instead of breaking both -->
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span class="font-mono text-[13px] font-medium whitespace-nowrap text-sub lowercase">{T.result.byWord}</span>
        <span class="flex items-center gap-5 font-mono text-[13px] font-medium whitespace-nowrap text-sub">
          {#if missed}<span class="flex items-center gap-1.5"><span class="size-2 rounded-full bg-bad"></span>{T.result.mistake}</span>{/if}
          <span class="flex items-center gap-1.5"><span class="size-2 rounded-full bg-ink"></span>{T.result.slowest}</span>
          {#if chart.goal !== null}<span class="flex items-center gap-1.5"><span class="w-4 border-t-2 border-dashed border-faint"></span><span class="lowercase">{T.goal.label}</span></span>{/if}
        </span>
      </div>
      <div class="grid grid-cols-[32px_1fr] gap-x-3">
        <div class="relative font-mono text-xs text-faint" aria-hidden="true">
          {#each chart.ticks as t (t.value)}<span class="absolute right-0 -translate-y-1/2 leading-none" style:top="{(t.y / H) * 100}%">{t.value}</span>{/each}
        </div>
        <div class="relative" style:aspect-ratio="{W} / {H}">
          <svg viewBox="0 0 {W} {H}" class="absolute inset-0 size-full overflow-visible" aria-hidden="true">
            {#each chart.ticks as t (t.value)}<line x1="0" x2={W} y1={t.y} y2={t.y} stroke="var(--ghost)" />{/each}
            {#if chart.goal !== null}<line x1="0" x2={W} y1={chart.goal} y2={chart.goal} stroke="var(--faint)" stroke-dasharray="4 5" />{/if}
            <g class="rise">
              <path d={chart.area} fill="var(--accent-text)" fill-opacity="0.07" />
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
              class="pointer-events-none absolute z-10 flex -translate-x-1/2 -translate-y-full gap-4 rounded-lg bg-surface px-3 py-2 font-mono text-sm whitespace-nowrap"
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

  <div class="enter flex flex-wrap items-end justify-between gap-x-6 gap-y-5 [animation-delay:120ms]">
    <!-- Learn: what the round did to each letter it typed, its accuracy now and the change -->
    {#if result.letters?.length}
      <span class="flex flex-col gap-1.5" data-letters>
        <span class="flex flex-wrap items-baseline gap-x-5 gap-y-1">
          {#each result.letters as l (l.char)}
            {@const d = l.now - l.was}
            <span class="flex items-baseline gap-1.5 font-mono"
              ><b class="finger-text text-xl font-semibold" style:--finger={fingerColor(l.char)}>{l.char}</b><span class="text-sm text-ink tabular-nums">{l.now}%</span
              >{#if d}<span class="text-sm font-semibold {d > 0 ? 'text-good-text' : 'text-bad'}">{d > 0 ? "▲" : "▼"}{Math.abs(d)}</span>{/if}</span
            >
          {/each}
        </span>
        <span class="font-mono text-[13px] font-medium text-sub lowercase">{T.result.letters}</span>
      </span>
    {/if}
    <!-- Reinforce: the weak pairs the round typed, each with its change against its time before -->
    {#if result.pairs.length}
      <span class="flex flex-col gap-1.5" use:about={T.result.against}>
        <span class="flex flex-wrap items-baseline gap-x-5 gap-y-1">
          {#each result.pairs as p (p.pair)}
            {@const moved = pairMark(p)}
            <span class="flex items-baseline gap-1.5 font-mono"
              ><b class="text-xl font-semibold text-ink">{p.pair}</b><span class="text-sm text-sub tabular-nums">{Math.round(p.now)}</span
              >{#if moved}<span class="text-sm font-semibold {moved.color}">{moved.text}</span>{/if}</span
            >
          {/each}
        </span>
        <span class="font-mono text-[13px] font-medium text-sub lowercase">{T.result.pairs}</span>
      </span>
    {/if}
    <span class="ml-auto flex h-7 items-center gap-2 self-end font-ui text-sm text-dim"><kbd class="kbd" aria-hidden="true">tab</kbd>{T.result.next}</span>
  </div>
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
