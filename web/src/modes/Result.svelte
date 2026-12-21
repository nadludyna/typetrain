<script lang="ts">
  // The result of a round, above the board. Left: its numbers, the mode's main measure first. Right: the speed of each
  // word, a red dot on a word with a mistake, the slowest words named, and above it what the round reached or changed.
  // What it did to each letter is on the keys (typing/caps.ts). The footer names the keys that close it.
  import { T } from "../core/texts.svelte";
  import { edge, nearest } from "../ui/nearest";
  import { roundChart } from "./chart";
  import Chip from "./Chip.svelte";
  import { learnTarget } from "./learn";
  import { bestChip, changeChip, MEASURE } from "./look";
  import type { RoundResult } from "./result";
  import Band from "../ui/Band.svelte";
  import Figure from "../ui/Figure.svelte";

  let { result }: { result: RoundResult } = $props();

  const target = $derived(learnTarget());
  const first = $derived(result.measures[0]);
  const rest = $derived(result.measures.slice(1));
  const record = $derived(first && bestChip(first));

  // what the round reached, said as words: Learn's letter at its mark, Reinforce's speed at its goal
  const reached = $derived.by(() => {
    if (!first) return "";
    if (first.kind === "accuracy") {
      return target && target.letter.level >= target.line ? T.result.markReached : "";
    }
    return first.mark !== undefined && first.value >= first.mark ? T.result.goalReached : "";
  });

  // the line's field, in its own units: stretched to the room it gets
  const W = 600;
  const H = 150;
  const line = $derived(roundChart(result.words, W, H, first?.kind === "speed" ? first.mark : undefined));

  // the word pointed at, over its point
  // index of the word nearest the pointer along x (ui/nearest.ts); null when the pointer is off the chart
  let pointed = $state<number | null>(null);
  const shown = $derived(pointed === null ? null : line?.points[pointed]);
</script>

<section class="h-full font-ui" aria-label={T.name.result}>
  <Band>
    {#snippet name()}{#if first}{MEASURE[first.kind].label()}{/if}{/snippet}
    {#snippet main()}{#if first}<Figure value={Math.round(first.value)} unit={MEASURE[first.kind].unit()} label={MEASURE[first.kind].label()} main />{/if}{/snippet}
    {#snippet others()}{#each rest as m (m.kind)}<Figure value={Math.round(m.value)} unit={MEASURE[m.kind].unit()} label={MEASURE[m.kind].label()} />{/each}{/snippet}
    {#snippet said()}
      {#if result.tired}<span>{T.tired}</span>{:else}<span class="lowercase">{T.result.byWord}</span>{/if}
      <span class="flex flex-wrap items-center gap-x-5">
        {#if reached}<span class="inline-flex gap-1.5 font-semibold text-ink"><span class="text-accent-text" aria-hidden="true">✓</span>{reached}</span>{/if}
        {#if record}<Chip chip={record} />{/if}
        {#each result.changes as c (c.kind)}<Chip chip={changeChip(c)} />{/each}
      </span>
    {/snippet}
    {#snippet chart()}{#if line}
        <div class="relative mt-2 min-h-0 flex-1 max-md:h-[120px] max-md:flex-none" use:nearest={{ xs: line.points.map((p) => p.x), width: W, pick: (i) => (pointed = i) }}>
          <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" class="absolute inset-0 size-full overflow-visible" aria-hidden="true">
            {#if line.goal !== null}<line x1="0" x2={W} y1={line.goal} y2={line.goal} stroke="var(--faint)" stroke-dasharray="4 5" vector-effect="non-scaling-stroke" />{/if}
            <g class="rise">
              <path d={line.line} fill="none" stroke="var(--accent-text)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" />
            </g>
            {#if shown}<line x1={shown.x} x2={shown.x} y1="0" y2={H} stroke="var(--faint)" vector-effect="non-scaling-stroke" />{/if}
          </svg>
          {#if line.goal !== null}<span class="absolute right-0 -translate-y-full pb-1 text-[13px] font-medium text-sub lowercase" style:top="{(line.goal / H) * 100}%">{T.goal.label}</span>{/if}
          <!-- the scale: how fast its top and its foot are -->
          {#each [line.ticks[0], line.ticks.at(-1)] as t (t?.y)}{#if t}<span class="absolute right-full -translate-y-1/2 pr-3 font-mono text-[13px] text-faint max-md:hidden" style:top="{(t.y / H) * 100}%">{t.value}</span>{/if}{/each}
          {#each line.points as p (p.x)}
            <span
              class="pointer-events-none absolute grid size-4 -translate-x-1/2 -translate-y-1/2 place-items-center max-md:size-1.5"
              style:left="{(p.x / W) * 100}%"
              style:top="{(p.y / H) * 100}%"
              >{#if p.word.acc < 100}<span class="size-3 rounded-full bg-bad shadow-[0_0_0_3px_var(--paper)] max-md:size-1.5"></span
                >{:else if p.slow || p === shown}<span class="size-2.5 rounded-full bg-ink shadow-[0_0_0_3px_var(--paper)] max-md:size-1.5"></span>{/if}</span
            >
          {/each}
          {#if shown}
            <span
              class="pointer-events-none absolute z-10 flex -translate-y-full gap-4 rounded-lg bg-(--key) px-3 py-2 font-mono text-sm whitespace-nowrap {edge(shown.x / W)}"
              style:left="{(shown.x / W) * 100}%"
              style:top="calc({(shown.y / H) * 100}% - 12px)"
              role="tooltip"
            >
              <b class="text-ink">{shown.word.word}</b>
              <span><b class="text-ink">{shown.word.wpm ?? "–"}</b> <span class="text-sub">{T.live.wpm}</span></span>
              <b class={shown.word.acc < 100 ? "text-bad" : "text-ink"}>{shown.word.acc}%</b>
              <span><b class="text-ink">{(shown.word.ms / 1000).toFixed(2)}</b> <span class="text-sub">{T.live.seconds}</span></span>
            </span>
          {/if}
        </div>
        <!-- the slowest words, each under its point with its speed; at an edge a name keeps inside the line's width -->
        <div class="relative mt-3 h-4 flex-none font-mono text-sm leading-none max-md:hidden">
          {#each line.points.filter((p) => p.named) as p (p.x)}
            <span
              class="absolute whitespace-nowrap {p.anchor === 'start' ? '' : p.anchor === 'end' ? '-translate-x-full' : '-translate-x-1/2'}"
              style:left="{(p.x / W) * 100}%"><b class="font-semibold text-ink">{p.word.word}</b> <span class="text-sub">{p.wpm}</span></span
            >
          {/each}
        </div>
    {/if}{/snippet}
  </Band>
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
