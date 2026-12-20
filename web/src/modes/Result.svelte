<script lang="ts">
  // A Learn or Reinforce round's result: a screen of its own, in the place of the round, one block as the stats are.
  // At the top the round's numbers in one row, the mode's own measure first and largest, in the accent; at the row's
  // right, as words, what the round reached (the mark, the goal, a best) and changed. Then the round as a line across
  // the whole column, a point a word: a red dot a word with a mistake, the slowest words named under it; a point
  // pointed at shows its word. Under the line what the round did to the letters (Learn) or the weak pairs and what
  // the next round leans on (Reinforce). The keys that leave it (tab, esc) are named in the footer.
  import { T } from "../core/texts.svelte";
  import { edge, nearest } from "../ui/nearest";
  import { roundChart } from "./chart";
  import Chip from "./Chip.svelte";
  import { learnTarget } from "./learn";
  import { bestChip, changeChip, MEASURE } from "./look";
  import type { RoundResult } from "./result";

  let { result }: { result: RoundResult } = $props();

  const main = $derived(result.measures[0]);
  const others = $derived(result.measures.slice(1));
  const record = $derived(main && bestChip(main));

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
  // index of the word nearest the pointer along x (ui/nearest.ts); null when the pointer is off the chart
  let pointed = $state<number | null>(null);
  const shown = $derived(pointed === null ? null : chart?.points[pointed]);
</script>

{#snippet number(label: string, value: string, unit = "", tone = "text-ink", size = "text-[52px] max-md:text-[40px]")}
  <!-- a number, its unit beside it, its name under it -->
  <span class="flex flex-col gap-2">
    <b class="font-mono leading-none font-semibold tracking-[-0.03em] whitespace-nowrap tabular-nums {size} {tone}"
      >{value}{#if unit}<small class="{unit === '%' ? '' : 'ml-1'} text-lg font-medium tracking-normal text-sub">{unit}</small>{/if}</b
    >
    <span class="text-sm font-medium whitespace-nowrap text-sub lowercase">{label}</span>
  </span>
{/snippet}

<!-- a name over or before what it names: Reinforce's pairs, Learn's letters, the line -->
{#snippet name(text: string)}<span class="text-sm font-medium whitespace-nowrap text-sub lowercase">{text}</span>{/snippet}

<!-- laid out as the stats are, one column: the round's numbers with what it reached at their right, then the round as
     a line across the column, then what it did to the letters (Learn) or the weak pairs (Reinforce). The keys that go
     on are named in the footer, as everywhere -->
<section class="flex h-full w-full flex-col justify-center gap-12 font-ui max-md:justify-start max-md:gap-9" aria-label={T.name.result}>
  <div class="enter flex items-center justify-between gap-x-10 gap-y-6 max-md:flex-col max-md:items-start">
    <!-- side by side from the left, not spread to the edges: two or three numbers read as one group; their names on
         one line -->
    <div class="flex items-end gap-x-16 gap-y-6 max-md:flex-wrap max-md:gap-x-10" data-numbers>
      {#if main}{@render number(MEASURE[main.kind].label(), String(Math.round(main.value)), MEASURE[main.kind].unit(), "text-accent-text", "text-[88px] max-md:text-[56px]")}{/if}
      {#each others as m (m.kind)}{@render number(MEASURE[m.kind].label(), String(Math.round(m.value)), MEASURE[m.kind].unit(), "text-ink")}{/each}
    </div>
    <!-- what the round reached and changed, as words in their colours, one under another at the row's right -->
    {#if reached || record || result.changes.length || result.tired}
      <div class="flex flex-col items-end gap-2 text-right text-[15px] max-md:items-start max-md:text-left">
        {#if reached}<span class="inline-flex gap-1.5 font-semibold text-good-text"><span aria-hidden="true">✓</span>{reached}</span>{/if}
        {#if record}<Chip chip={record} />{/if}
        {#each result.changes as c (c.kind)}<Chip chip={changeChip(c)} />{/each}
        {#if result.tired}<span class="text-sm font-medium text-sub">{T.tired}</span>{/if}
      </div>
    {/if}
  </div>

  <div class="enter flex flex-col gap-9 [animation-delay:60ms]">
  {#if chart}
    <!-- in a narrow window no names stand under the line: room under it keeps its floor's number inside -->
    <div class="flex min-w-0 flex-col gap-2 max-md:pb-2">
      <!-- in a narrow window the legend goes under the name, whole, instead of breaking both -->
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        {@render name(T.result.byWord)}
        <span class="flex items-center gap-5 text-sm font-medium whitespace-nowrap text-sub">
          {#if chart.goal !== null}<span class="flex items-center gap-1.5"><span class="w-4 border-t-2 border-dashed border-faint"></span><span class="lowercase">{T.goal.label}</span></span>{/if}
        </span>
      </div>
      <div class="grid grid-cols-[32px_1fr] gap-x-3">
        <div class="relative font-mono text-xs text-faint" aria-hidden="true">
          {#each chart.ticks as t (t.value)}<span class="absolute right-0 -translate-y-1/2 leading-none" style:top="{(t.y / H) * 100}%">{t.value}</span>{/each}
        </div>
        <div class="relative" style:aspect-ratio="{W} / {H}" use:nearest={{ xs: chart.points.map((p) => p.x), width: W, pick: (i) => (pointed = i) }}>
          <svg viewBox="0 0 {W} {H}" class="absolute inset-0 size-full overflow-visible" aria-hidden="true">
            {#each chart.ticks as t (t.value)}<line x1="0" x2={W} y1={t.y} y2={t.y} stroke="var(--ghost)" />{/each}
            {#if chart.goal !== null}<line x1="0" x2={W} y1={chart.goal} y2={chart.goal} stroke="var(--faint)" stroke-dasharray="4 5" />{/if}
            <g class="rise">
              <path d={chart.area} fill="var(--accent-text)" fill-opacity="0.07" />
              <path d={chart.line} fill="none" stroke="var(--accent-text)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
            </g>
            {#if shown}<line x1={shown.x} x2={shown.x} y1="0" y2={H} stroke="var(--faint)" />{/if}
          </svg>
          <!-- a narrow window has nothing to point with: its marks are small enough to stay inside the field at its ends -->
          {#each chart.points as p (p.x)}
            <span
              class="pointer-events-none absolute grid size-4 -translate-x-1/2 -translate-y-1/2 place-items-center max-md:size-1.5"
              style:left="{(p.x / W) * 100}%"
              style:top="{(p.y / H) * 100}%"
              >{#if p.word.acc < 100}<span class="size-2.5 rounded-full bg-bad shadow-[0_0_0_2px_var(--paper)] max-md:size-1.5"></span
                >{:else if p.slow || p === shown}<span class="size-2 rounded-full bg-ink shadow-[0_0_0_2px_var(--paper)] max-md:size-1.5"></span>{/if}</span
            >
          {/each}
          {#if shown}
            <span
              class="pointer-events-none absolute z-10 flex -translate-y-full gap-4 rounded-lg bg-surface px-3 py-2 font-mono text-sm whitespace-nowrap {edge(shown.x / W)}"
              style:left="{(shown.x / W) * 100}%"
              style:top="calc({(shown.y / H) * 100}% - 10px)"
              role="tooltip"
            >
              <b class="text-ink">{shown.word.word}</b>
              <span><b class="text-ink">{shown.word.wpm ?? "–"}</b> <span class="text-sub">{T.live.wpm}</span></span>
              <b class={shown.word.acc < 100 ? "text-bad" : "text-good-text"}>{shown.word.acc}%</b>
              <span><b class="text-ink">{(shown.word.ms / 1000).toFixed(2)}</b> <span class="text-sub">{T.live.seconds}</span></span>
            </span>
          {/if}
        </div>
        <!-- the slowest words, each under its point with its speed; at an edge a name keeps inside the line's width -->
        <div class="relative col-start-2 mt-2 h-4 font-mono text-[13px] leading-none max-md:hidden">
          {#each chart.points.filter((p) => p.named) as p (p.x)}
            <span
              class="absolute whitespace-nowrap {p.anchor === 'start' ? '' : p.anchor === 'end' ? '-translate-x-full' : '-translate-x-1/2'}"
              style:left="{(p.x / W) * 100}%"><b class="font-semibold text-ink">{p.word.word}</b> <span class="text-sub">{p.wpm}</span></span
            >
          {/each}
        </div>
      </div>
    </div>
  {/if}
    <!-- under the line, its name before it: Learn's letters whose mastery the round moved, each with its mastery now and
         the change; Reinforce's weak pairs, each with its time in the round, and at the right what the next round leans
         on, which is not only this round's pairs -->
    {#if result.letters?.length}
      <div class="flex flex-wrap items-center gap-x-2 gap-y-2">
        <span class="mr-2">{@render name(T.result.letters)}</span>
        <span class="contents" data-letters>
          {#each result.letters as l (l.char)}
            <span class="flex h-9 items-baseline gap-1.5 rounded-lg bg-surface px-3 pt-[7px] font-mono whitespace-nowrap"
              ><b class="text-lg leading-none font-semibold text-ink">{l.char}</b><span class="text-sm leading-none text-ink tabular-nums">{l.now}%</span
              ><span class="text-sm leading-none tabular-nums {l.d > 0 ? 'text-good-text' : 'text-bad'}">{l.d > 0 ? "+" : "−"}{Math.abs(l.d)}</span></span
            >
          {/each}
        </span>
      </div>
    {:else if result.pairs.length || result.next?.length}
      <div class="flex flex-wrap items-center justify-between gap-x-10 gap-y-3">
        {#if result.pairs.length}
          <div class="flex flex-wrap items-center gap-x-2 gap-y-2">
            <span class="mr-2">{@render name(T.result.pairs)}</span>
            {#each result.pairs as p (p.pair)}
              <span class="flex h-9 items-baseline gap-2 rounded-lg bg-surface px-3 pt-[7px] font-mono whitespace-nowrap"
                ><b class="text-lg leading-none font-semibold text-ink">{p.pair}</b><span class="text-sm leading-none text-ink tabular-nums">{Math.round(p.now)}</span
                ></span
              >
            {/each}
          </div>
        {/if}
        {#if result.next?.length}<p class="text-sm font-medium text-sub lowercase" data-more>
            {T.result.more} <span class="font-mono whitespace-nowrap text-ink">{result.next.join(" · ")}</span>
          </p>{/if}
      </div>
    {/if}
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
