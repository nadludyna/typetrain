<script lang="ts">
  // The numbers above the board (a result, the stats). Left: the main measure with its name above it and smaller ones
  // below. Right: a chart with the row that explains it. The left column has one width on every screen, so the chart
  // never moves. While a key is pointed at, its letter takes the place of the numbers and of the row; the chart is
  // dimmed, as it is not about that letter.
  import type { Snippet } from "svelte";
  import { fingerColor } from "../core/keys";
  import { app, type Mode } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { type About, pairsNow } from "../modes/about";
  import Cap from "./Cap.svelte";
  import Figure from "./Figure.svelte";
  import { stack } from "./stack";

  let {
    mode,
    name,
    main,
    others,
    row,
    chart,
    letter,
    hint = "",
  }: {
    mode: Mode;
    name: Snippet;
    main: Snippet;
    others: Snippet;
    row: Snippet;
    chart: Snippet;
    /** the letter pointed at */
    letter: About | null;
    /** what the space bar says while it is pointed at */
    hint?: string;
  } = $props();

  const dark = $derived(app.layout?.fingers[app.layout.rows.flat().find((k) => k.char === letter?.char)?.finger ?? ""]?.color);
</script>

<!-- the numbers of a letter: each mode's own measure first, as on its keys -->
{#snippet level(a: About, main = false)}<Figure value={a.level} unit="%" label={T.letter.mastery} {main} />{/snippet}
{#snippet pace(a: About, main = false)}<Figure value={a.ms} unit={T.live.ms} label={T.letter.perPress} {main} />{/snippet}

<div class="band">
  <div class="stack" use:stack>
    <div class="named {letter ? 'under' : ''}">{@render name()}</div>
    {#if letter}
      <div class="named gap-2.5">
        <span class="h-[26px] w-7 flex-none" style:--c={fingerColor(letter.char)}><Cap label={letter.char.toUpperCase()} state={letter.ahead ? { fill: 0, ahead: true } : { fill: 1 }} color={dark} small /></span>
        {mode === "learn" ? T.letter.mastery : T.letter.perPress}
      </div>
    {/if}
  </div>
  <div class="row stack" use:stack>
    <div class="facts {letter || hint ? 'under' : ''}">{@render row()}</div>
    {#if letter}
      <div class="facts">
        {#if letter.ahead}<span class="lowercase">{T.letter.next}</span>{/if}
        {#if letter.note && !pairsNow(letter)}<span>{letter.note}</span>{/if}
        {#if letter.slips.length}<span><b class="chip slips">{letter.slips.reduce((n, s) => n + s.n, 0)}</b>{T.letter.instead(letter.char)}</span>{/if}
        {#if letter.pairs.length}<span><b class="chip {letter.pairs.some((p) => p.next) ? 'next' : ''}">{T.live.ms}</b>{T.letter.slowPairs}</span>{/if}
        {#if pairsNow(letter)}<span>{pairsNow(letter)}</span>{/if}
        {#if mode === "learn" && !letter.ahead}<span class="text-ink md:ml-auto">{letter.char === app.learnPick ? T.letter.clickUndo : T.letter.click}</span>{/if}
      </div>
    {:else if hint}<div class="facts"><span>{hint}</span></div>{/if}
  </div>
  <div class="numbers stack" use:stack>
    <div class="column {letter ? 'under' : ''}" data-numbers>
      {@render main()}
      <div class="others">{@render others()}</div>
    </div>
    {#if letter}
      <div class="column" data-letter={letter.char}>
        {#if mode === "learn"}{@render level(letter, true)}{:else}{@render pace(letter, true)}{/if}
        <div class="others">
          {#if mode === "learn"}{@render pace(letter)}{:else}{@render level(letter)}{/if}
          <Figure value={letter.presses} label={T.letter.presses(letter.presses)} />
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
    grid-template: var(--head-room) minmax(0, 1fr) / 252px minmax(0, 1fr);
    column-gap: 52px;
    color: var(--sub);
    font-size: 15px;
    font-weight: 500;
    white-space: nowrap;
  }
  .named {
    display: flex;
    height: 30px;
    align-items: center;
    text-transform: lowercase;
  }
  .named :global(.legend) {
    text-transform: uppercase;
  }
  /* one line, always: a fact that has no room is left out whole. The order says which stay */
  .facts {
    display: flex;
    height: 30px;
    flex-wrap: wrap;
    column-gap: 20px;
    overflow: hidden;
  }
  .facts > :global(*) {
    display: flex;
    height: 30px;
    align-items: center;
    gap: 8px;
  }
  /* the top of the number is level with the top of the text's letters */
  .column {
    display: flex;
    flex-direction: column;
    padding-top: 11px;
  }
  @media (max-height: 43.74em) {
    .column {
      padding-top: 4px;
    }
  }
  .others {
    display: flex;
    margin-top: auto; /* at the foot also when there is no main number */
    gap: 24px;
  }
  /* only the drawing: the text on the chart stays readable */
  .chart :global(:is(svg, .dot)) {
    transition: opacity 180ms var(--ease);
  }
  .chart.aside :global(:is(svg, .dot)) {
    opacity: 0.35;
  }
  /* a laptop at 200 % zoom: a low head row leaves the numbers and the chart the height they need. The facts beside it have
     no room in one line there, so they have two, always, and the chart keeps its height */
  @media (max-width: 47.94em) and (max-height: 39.99em) {
    .band {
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
    .numbers {
      height: calc(var(--text-room) - 26px);
      align-self: end;
    }
    .others {
      gap: 16px;
    }
  }
  /* the variant stacked (app.css) */
  @media (max-width: 39.94em), (max-width: 47.94em) and (min-height: 40em) {
    .band {
      display: flex;
      height: auto;
      flex-direction: column;
      gap: 12px;
    }
    .facts {
      height: auto;
    }
    .row {
      order: 1;
    }
    .chart {
      order: 2;
    }
    .column {
      gap: 20px;
    }
  }
</style>
