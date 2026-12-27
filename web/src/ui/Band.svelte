<script lang="ts">
  // The layout of the stats, above the board. Left: a large number with its name above it and smaller ones below. Right:
  // a chart with the row that explains it. While a key is pointed at, its letter takes the place of the numbers and of
  // the row; the chart is dimmed, as it is not about that letter.
  import type { Snippet } from "svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { type About, pairsLabel, pairsNow, pairsSign } from "../modes/about";
  import { levelName } from "../modes/learn";
  import Cap from "./Cap.svelte";
  import Figure from "./Figure.svelte";
  import { stack } from "./stack";

  let {
    name,
    numbers,
    row,
    chart,
    letter,
    hint = "",
  }: {
    name: Snippet;
    /** the large number, then the smaller ones in an element with the class `others` */
    numbers: Snippet;
    row: Snippet;
    chart: Snippet;
    /** the letter pointed at */
    letter: About | null;
    /** what the space bar says while it is pointed at */
    hint?: string;
  } = $props();

  // the numbers of the letter: the mode's own first, as on its keys
  const level = $derived({ value: letter?.level ?? null, unit: "%", label: levelName() });
  const pace = $derived({ value: letter?.ms ?? null, unit: T.live.ms, label: T.letter.perPress });
  const [first, second] = $derived(letter?.main === "ms" ? [{ ...pace, label: T.letter.time }, level] : [level, pace]);

  const dark = $derived(app.layout?.fingers[app.layout.rows.flat().find((k) => k.char === letter?.char)?.finger ?? ""]?.color);
</script>

<div class="band">
  <div class="stack" use:stack>
    <div class="named {letter ? 'under' : ''}">{@render name()}</div>
    {#if letter}
      <div class="named gap-2.5">
        <span class="h-[26px] w-7 flex-none"><Cap label={letter.char.toUpperCase()} state={letter.ahead ? { fill: 0, ahead: letter.ahead === 1, closed: letter.ahead > 1 } : { fill: 1 }} color={dark} small /></span>
        {first.label}
      </div>
    {/if}
  </div>
  <div class="row stack" use:stack>
    <div class="facts {letter || hint ? 'under' : ''}">{@render row()}</div>
    {#if letter}
      <div class="facts">
        {#if letter.ahead && !letter.goal}<span class="lowercase">{T.letter.opens(letter.ahead)}</span>{/if}
        {#if letter.goal && !pairsNow(letter)}<span>{letter.goal.says} <b class="font-mono font-semibold text-ink">{letter.goal.at}</b></span>{/if}
        {#if letter.slips.length}<span><b class="chip slips">{letter.slips.reduce((n, s) => n + s.n, 0)}×</b>{T.letter.instead(letter.char)}</span>{/if}
        {#if letter.pairs[0]}<span><b class="chip {letter.pairs[0].next ? 'next' : ''}" aria-hidden="true">{pairsSign(letter.pairs)}</b>{pairsLabel(letter.pairs)}</span>{/if}
        {#if pairsNow(letter)}<span>{pairsNow(letter)}</span>{/if}
        {#if letter.pick}<span class="text-ink md:ml-auto">{letter.char === app.learnPick ? T.letter.clickUndo : T.letter.click}</span>{/if}
      </div>
    {:else if hint}<div class="facts"><span>{hint}</span></div>{/if}
  </div>
  <div class="numbers stack" use:stack>
    <div class="column {letter ? 'under' : ''}" data-numbers>{@render numbers()}</div>
    {#if letter}
      <div class="column" data-letter={letter.char}>
        <Figure {...first} main />
        <div class="others">
          <Figure value={letter.presses} label={T.letter.presses(letter.presses)} />
          {#if second.value !== null}<Figure {...second} />{/if}
        </div>
      </div>
    {/if}
  </div>
  <div class="chart flex min-h-0 min-w-0 flex-col" class:aside={letter}>{@render chart()}</div>
</div>

<style>
  .band {
    display: grid;
    width: 100%;
    height: var(--text-room);
    --drop: calc(var(--head-room) - 40px); /* the head row is nearer to what it names than to the header */
    grid-template: var(--head-room) minmax(0, 1fr) / 232px minmax(0, 1fr);
    column-gap: 40px;
    color: var(--sub);
    font-size: 15px;
    font-weight: 500;
    white-space: nowrap;
  }
  /* the board is near: what its label says keeps clear of the numbers and of the chart. A lower window shows no label here */
  @media (min-height: 35em) and (max-height: 47.49em) {
    .band {
      padding-bottom: 8px;
    }
  }
  .named,
  .facts {
    margin-top: var(--drop);
  }
  .named {
    display: flex;
    height: 30px;
    align-items: center;
    text-transform: lowercase;
  }
  /* one line, always: a fact that has no room is left out whole. The order says which stay. Its sides reach out by the
     focus ring of a fact with a tip */
  .facts {
    display: flex;
    height: 30px;
    margin-inline: -6px;
    padding-inline: 6px;
    flex-wrap: wrap;
    column-gap: 18px; /* over three times the gap inside a fact, so a sign reads with the word after it */
    overflow: hidden;
    font-size: 14px;
  }
  .facts > :global(*) {
    display: flex;
    height: 30px;
    align-items: center;
    gap: 5px;
  }
  /* a chip stands on the page here, not on a key: on a dark page it needs an edge */
  .facts :global(.chip) {
    box-shadow: 0 0 0 1px var(--ghost);
  }
  .column {
    display: flex;
    flex-direction: column;
  }
  .column > :global(.others) {
    display: flex;
    margin-top: auto;
    gap: 20px;
  }
  /* the second number has one place, whichever letter is pointed at */
  .column > :global(.others > *) {
    min-width: 84px;
  }
  /* only the drawing, as one: the text on the chart stays readable */
  .chart :global(.drawn) {
    transition: opacity 180ms var(--ease);
  }
  .chart.aside :global(.drawn) {
    opacity: 0.35;
  }
  /* narrow, but still two columns: the facts take two lines, from the chart's height */
  @media (min-width: 47.95em) and (max-width: 59.94em) {
    .band {
      --drop: 0px;
      grid-template-rows: 62px minmax(0, 1fr);
    }
    .facts {
      height: 60px;
    }
  }
  /* a laptop at 200 % zoom: a low head row leaves the numbers and the chart the height they need. The facts beside it have
     no room in one line there, so they have two, always, and the chart keeps its height */
  @media (max-width: 47.94em) and (max-height: 39.99em) {
    .band {
      --drop: 0px;
      grid-template: 40px minmax(0, 1fr) / 220px minmax(0, 1fr);
      gap: 6px 44px;
      font-size: 13px;
    }
    .named,
    .facts > :global(*) {
      height: 20px;
    }
    .facts {
      height: 40px;
      column-gap: 14px;
    }
    .column > :global(.others) {
      gap: 16px;
    }
  }
  @media (min-width: 39.95em) and (max-width: 47.94em) and (max-height: 39.99em) {
    .numbers {
      height: calc(var(--text-room) - 26px);
      align-self: end;
    }
  }
  /* the variant stacked (app.css) */
  @media (max-width: 39.94em), (max-width: 47.94em) and (min-height: 40em) {
    .band {
      --drop: 0px;
      display: flex;
      height: auto;
      min-height: 100%;
      flex-direction: column;
      gap: 12px;
    }
    .facts {
      height: auto;
      max-height: 52px; /* two lines: with more the foot of the chart would have no room */
    }
    .facts > :global(*) {
      height: 26px;
    }
    .row {
      order: 1;
    }
    .chart {
      flex: 1;
      order: 2;
    }
    .column {
      gap: 14px;
    }
  }
</style>
