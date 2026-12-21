<script lang="ts">
  // A round's result, in the text's place: at the left its numbers, the mode's own measure first and largest, in the
  // accent; at the right the round as a line, a point a word: a red dot a word with a mistake, the slowest words named
  // under it, a point pointed at says its word; over the line what the round reached (the mark, the goal, a best) and
  // changed. What it did to the letters is on the board, which stands under it: each key takes what the round gave it
  // (typing/caps.ts). In the row over the letters, what the board's numbers are (Learn), or the weak pairs and what the
  // next round leans on (Reinforce). The keys that leave it (tab, esc) are named in the footer.
  import { T } from "../core/texts.svelte";
  import { edge, nearest } from "../ui/nearest";
  import { paceMark } from "../typing/caps";
  import { roundChart } from "./chart";
  import Chip from "./Chip.svelte";
  import { learnNote, learnTarget } from "./learn";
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

<section class="flex h-full w-full flex-col font-ui max-md:h-auto max-md:gap-6" aria-label={T.name.result}>
  <Band>
    {#snippet name()}{#if first}{MEASURE[first.kind].label()}{/if}{/snippet}
    {#snippet main()}{#if first}<Figure value={Math.round(first.value)} unit={MEASURE[first.kind].unit()} label={MEASURE[first.kind].label()} main />{/if}{/snippet}
    {#snippet others()}{#each rest as m (m.kind)}<Figure value={Math.round(m.value)} unit={MEASURE[m.kind].unit()} label={MEASURE[m.kind].label()} />{/each}{/snippet}
    {#snippet said()}
      <span class="lowercase">{T.result.byWord}</span>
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

  <!-- the row over the letters -->
  <div class="flex h-(--row-room) flex-none items-end max-md:h-auto tiny:hidden">
    <div class="flex h-9 w-full items-center justify-between gap-x-8 text-[15px] font-medium whitespace-nowrap text-sub max-md:h-auto max-md:flex-wrap">
      {#if first?.kind === "accuracy"}
        <span class="lowercase">{T.result.letters}</span>
        {#if target}<span class="min-w-0 truncate">{learnNote(target.letter, Math.floor(target.letter.level))}</span>{/if}
      {:else if result.pairs.length || result.next?.length}
        {#if result.pairs.length}
          <span class="flex items-baseline gap-4"
            ><span class="lowercase">{T.result.pairs}</span>
            {#each result.pairs as p (p.pair)}<span class="font-mono"><b class="font-semibold text-ink">{p.pair}</b> {Math.round(p.now)}</span>{/each}</span
          >
        {/if}
        {#if result.next?.length}<span class="lowercase" data-more>{T.result.more} <b class="font-mono font-semibold text-ink">{result.next.join(" ")}</b></span>{/if}
      {:else}<span>{T.stats.fullPace(paceMark())}</span>{/if}
      {#if result.tired}<span>{T.tired}</span>{/if}
    </div>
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
