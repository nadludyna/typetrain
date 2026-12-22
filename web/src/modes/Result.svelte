<script lang="ts">
  // The result of a round, above the board. Left: its numbers, the mode's main measure first. Right: the speed of each
  // word, a red cross on a word with a mistake, a dot on the slowest words, which are named, and above it what the round
  // changed. What it did to each letter, and the slow pairs the next round brings more of, are on the keys
  // (typing/caps.ts); pointing at a key shows what is known about its letter. The footer names the keys that close it.
  import type { Mode } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { pointed } from "../typing/board.svelte";
  import Band from "../ui/Band.svelte";
  import Figure from "../ui/Figure.svelte";
  import Plot from "../ui/Plot.svelte";
  import { about } from "./about";
  import Chip from "./Chip.svelte";
  import { roundChart } from "./chart";
  import { learnTarget } from "./learn";
  import { bestChip, changeChip, MEASURE } from "./look";
  import type { RoundResult } from "./result";

  let { result, mode }: { result: RoundResult; mode: Mode } = $props();

  const target = $derived(learnTarget());
  const first = $derived(result.measures[0]);
  const record = $derived(first && bestChip(first));
  // what the main measure reached: Learn's letter its mastery, Practice's speed its goal
  const reached = $derived.by(() => {
    if (!first) return "";
    if (first.kind === "accuracy") return target && target.letter.level >= target.line ? T.result.markReached : "";
    return first.mark !== undefined && first.value >= first.mark ? T.result.goalReached : "";
  });
  const goal = $derived(first?.kind === "speed" ? first.mark : undefined);
  // a new goal, or the rounds that measure for one, take the place of the goal in the row
  const goalNews = $derived(result.changes.filter((c) => c.kind === "goal" || c.kind === "measuring"));
  // the first of the other changes takes the place of the scale's name, the rest come last. A passed difficulty was
  // picked by the user, so it says the least
  const events = $derived(
    result.changes
      .filter((c) => c.kind !== "goal" && c.kind !== "measuring")
      .sort((a, b) => Number(a.kind === "passed") - Number(b.kind === "passed")),
  );

  const CROSS = "M-4.5-4.5 4.5 4.5M4.5-4.5-4.5 4.5"; // a mistake, told from a slow word by its form too

  let size = $state({ width: 590, height: 143 }); // of the chart; measured once it is on the page
  const line = $derived(roundChart(result.words, size.width, size.height, goal));
  const unit = $derived(MEASURE.speed.unit());
  const said = (n: number) => {
    const w = line?.points[n]?.word;
    return w ? `${w.word}: ${w.wpm} ${unit}, ${w.acc} %, ${(w.ms / 1000).toFixed(2)} ${T.live.seconds}` : "";
  };
</script>

<section class="h-full" aria-label={T.name.result}>
  <Band {mode} letter={about(pointed(), mode, result)}>
    {#snippet name()}
      {#if first}{MEASURE[first.kind].label()}{#if record}<span class="whitespace-pre">, <Chip chip={record} /></span>{:else if reached}<span class="whitespace-pre text-ink">, {reached}</span>{/if}{/if}
    {/snippet}
    {#snippet main()}{#if first}<Figure value={Math.round(first.value)} unit={MEASURE[first.kind].unit()} label={MEASURE[first.kind].label()} main />{/if}{/snippet}
    {#snippet others()}{#each result.measures.slice(1) as m (m.kind)}<Figure value={Math.round(m.value)} unit={MEASURE[m.kind].unit()} label={MEASURE[m.kind].label()} />{/each}{/snippet}
    {#snippet row()}
      {#each events.slice(0, 1) as c (c.kind)}<Chip chip={changeChip(c)} />{:else}<span class={result.tired ? "" : "lowercase"}>{result.tired ? T.tired : `${T.result.speed}, ${unit}`}</span>{/each}
      {#each goalNews as c (c.kind)}<Chip chip={changeChip(c)} />{:else}
        {#if line && line.goal !== null}<span class="lowercase"><span class="w-5 border-t-2 border-dashed border-faint"></span>{T.goal.label} <b class="font-mono font-semibold text-ink">{goal}</b></span>{/if}
      {/each}
      {#if result.next?.length}<span><b class="chip next">{T.live.ms}</b>{T.result.more}</span>{/if}
      {#each events.slice(1) as c (c.kind)}<Chip chip={changeChip(c)} />{/each}
    {/snippet}
    {#snippet chart()}
      {#if line}
        <Plot name={T.result.byWord} points={line.points} line={line.line} ticks={line.ticks} mark={line.goal} bind:size {said}>
          {#snippet tip(n)}
            {@const w = line.points[n]?.word}
            {#if w}<span>{w.word}</span><span>{w.wpm} <span class="text-sub">{unit}</span></span><span class={w.acc < 100 ? "text-bad" : ""}>{w.acc}%</span><span>{(w.ms / 1000).toFixed(2)} <span class="text-sub">{T.live.seconds}</span></span>{/if}
          {/snippet}
          {#snippet over(picked)}
            {#each line.points as p, n (n)}
              {#if n !== picked && p.word.acc < 100}
                <svg class="pointer-events-none absolute size-5 -translate-1/2 stroke-bad" style:left="{p.x}px" style:top="{p.y}px" viewBox="-10 -10 20 20" fill="none" stroke-linecap="round" aria-hidden="true" data-miss
                  ><path d={CROSS} class="stroke-paper" stroke-width="9" /><path d={CROSS} stroke-width="3" /></svg
                >
              {:else if n !== picked && p.slow}<span class="dot bg-ink" style:left="{p.x}px" style:top="{p.y}px"></span>{/if}
            {/each}
          {/snippet}
          <!-- the slowest words, each under its point with its speed -->
          {#snippet foot()}
            {#each line.points as p, n (n)}
              {#if p.name !== null}<span class="absolute top-0 text-sm leading-none stacked:hidden" style:left="{p.name}px"><b class="font-semibold text-ink">{p.word.word}</b> <span class="text-sub">{p.wpm}</span></span>{/if}
            {/each}
          {/snippet}
        </Plot>
      {/if}
    {/snippet}
  </Band>
</section>

<style>
  /* the system does not replace the colours of an svg */
  @media (forced-colors: active) {
    [data-miss] > path {
      stroke: Canvas;
    }
    [data-miss] > path:last-child {
      stroke: CanvasText;
    }
  }
</style>
