<script lang="ts">
  // A line chart above the board: a line in the accent and the value of the point nearest the pointer. The large one has
  // two axes (a scale on the left, its unit where they meet, and at the foot a tick for every point), a dashed line to
  // reach, a label at that point and a row under it; what the small one points at, its screen says. From the keyboard a
  // chart is one tab stop and the arrow keys move along its points.
  import type { Snippet } from "svelte";
  import { edge, nearest } from "./nearest";

  interface Spot {
    x: number;
    y: number;
  }

  let {
    name,
    points,
    line,
    small = false,
    behind = "",
    ticks = [],
    stops = [],
    unit = "",
    corner = "",
    mark = null,
    head = 0,
    size = $bindable(),
    picked = $bindable(null),
    said,
    tip,
    marks,
    over,
    foot,
  }: {
    /** the accessible name */
    name: string;
    points: Spot[];
    line: string;
    /** a line among the numbers, as high as a line of text */
    small?: boolean;
    /** a second path, faint, under the line */
    behind?: string;
    /** the scale, its lowest number last, on the other axis; without it the chart has no axes */
    ticks?: { value: number; y: number }[];
    /** the ticks of that other axis */
    stops?: number[];
    /** the unit written with each of the scale's numbers, or once, where the axes meet */
    unit?: string;
    corner?: string;
    mark?: number | null;
    /** px at the top with text over the lines, which the label of a point leaves free */
    head?: number;
    /** the room the chart got, in px: what it is drawn from is laid out to it */
    size: { width: number; height: number };
    /** the point pointed at */
    picked?: number | null;
    /** a point in words, for a screen reader */
    said: (index: number) => string;
    /** the label of the point pointed at */
    tip?: Snippet<[number]>;
    /** marks on the lines */
    marks?: Snippet<[number | null]>;
    /** text on the chart */
    over?: Snippet;
    /** the row under the chart, from its right end to its left */
    foot?: Snippet;
  } = $props();

  const at = $derived(picked === null ? undefined : points[picked]);
  const last = $derived(points.length - 1);

  // the label of the point is over it, or under it where it would cover the text at the top
  const LABEL = 32; // px, its height
  const AWAY = 12;
  const under = $derived(!!head && !!at && at.y - AWAY - LABEL < head);

  function walk(e: KeyboardEvent) {
    const from = picked ?? last;
    const to = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: last }[e.key];
    if (to === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    picked = Math.min(last, Math.max(0, to));
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex (with no points there is nothing to move along, and no tab stop) -->
<div
  class="relative rounded-sm outline-offset-8 {small ? 'h-7 flex-none' : 'mt-2 min-h-0 flex-1 stacked:min-h-[92px] stacked:short:min-h-20'} {ticks.length ? 'stacked:ml-11' : ''}"
  role={points.length ? "slider" : "img"}
  tabindex={points.length ? 0 : undefined}
  aria-label={name}
  aria-valuemin={points.length ? 1 : undefined}
  aria-valuemax={points.length || undefined}
  aria-valuenow={points.length ? (picked ?? last) + 1 : undefined}
  aria-valuetext={points.length ? said(picked ?? last) : undefined}
  onkeydown={walk}
  onfocus={(e) => {
    if (e.currentTarget.matches(":focus-visible")) picked = last;
  }}
  onblur={() => (picked = null)}
  use:nearest={{ xs: points.map((p) => p.x), width: size.width, pick: (i) => (picked = i) }}
  bind:clientWidth={size.width}
  bind:clientHeight={size.height}
  data-plot
>
  <div class="drawn pointer-events-none absolute inset-0">
    {#if ticks.length}
      {#each ticks.slice(0, -1) as t (t.value)}{#if t.y !== mark}<i class="axis level inset-x-0 border-t" style:top="{t.y}px"></i>{/if}{/each}
      <i class="axis bottom-0 border-l" style:top="{ticks[0]?.y}px"></i>
      <i class="axis inset-x-0 top-full border-t"></i>
      {#each stops as x (x)}<i class="axis top-full h-1.5 border-l" style:left="{x}px"></i>{/each}
    {/if}
    <svg class="lines relative size-full overflow-visible" fill="none" stroke-linejoin="round" aria-hidden="true">
      {#if mark !== null}<line x1="0" x2={size.width} y1={mark} y2={mark} stroke="var(--faint)" stroke-dasharray="4 5" shape-rendering="crispEdges" style:stroke-width="var(--dot)" />{/if}
      {#if behind}<path d={behind} stroke="var(--behind)" stroke-width="1.5" />{/if}
      <path class="main" d={line} stroke="var(--accent-line)" stroke-width={small ? 2 : 3} stroke-linecap="round" />
      {#if at}<line x1={at.x} x2={at.x} y1={head} y2={size.height} stroke="var(--faint)" />{/if}
    </svg>
    {@render marks?.(picked)}
  </div>
  {#each ticks as t (t.y)}<span class="absolute right-full -translate-y-1/2 pr-3 font-mono text-[13px] text-faint" style:top="{t.y}px" aria-hidden="true">{t.value}{unit}</span>{/each}
  {#if corner && ticks.length}<span class="absolute top-[calc(100%+10px)] right-full pr-3 font-mono text-[13px] leading-4 text-faint stacked:hidden" aria-hidden="true">{corner}</span>{/if}
  {@render over?.()}
  {#if at && picked !== null}
    <span class="dot at bg-ink" style:left="{at.x}px" style:top="{at.y}px"></span>
    {#if tip}<span
      class="pointer-events-none absolute z-10 flex items-center gap-3 rounded-lg bg-(--key) px-3 font-mono text-sm font-semibold whitespace-nowrap text-ink {edge(at.x / size.width)}"
      style:left="{at.x}px"
      style:top="{under ? Math.min(at.y + AWAY, size.height - LABEL) : at.y - AWAY - LABEL}px"
      style:height="{LABEL}px"
      data-point>{@render tip(picked)}</span
    >{/if}
  {/if}
</div>
<!-- one line, always: what has no room beside the rest is left out, from the left -->
{#if foot}<div class="relative mt-2.5 flex h-4 flex-none flex-row-reverse flex-wrap justify-between gap-x-4 overflow-hidden font-mono text-[13px] leading-4 text-faint" aria-hidden="true">{@render foot()}</div>{/if}

<style>
  div > :global(.dot) {
    position: absolute;
    width: 12px; /* a whole number of pixels on the page drawn 1.25 times bigger too, or it is no circle */
    height: 12px;
    border-radius: 50%;
    translate: -50% -50%;
    pointer-events: none;
  }
  /* the light theme draws the last round's dot in the ink too, so the picked one is yellow there */
  @media (forced-colors: none) {
    :global(:root[data-theme="light"]) .at {
      border: 2.5px solid var(--ink);
      background: var(--color-accent);
    }
  }
  .lines {
    --behind: color-mix(in srgb, var(--faint) 80%, var(--paper));
  }
  /* Borders, which the browser draws in whole pixels of the screen: of lines in the svg as thin as one, some fell between
     two pixels at 125 % and were not there. The scale is quieter than all the lines over it */
  .axis {
    position: absolute;
    border-color: var(--muted);
  }
  .level {
    border-color: color-mix(in srgb, var(--ghost) 60%, var(--paper));
  }
  /* the system does not replace the colours of an svg */
  @media (forced-colors: active) {
    .lines > * {
      stroke: GrayText;
    }
    .level {
      border-color: GrayText;
    }
    .lines > .main {
      stroke: CanvasText;
    }
    div > :global(.dot:is(.bg-ink, .bg-accent-line)) {
      forced-color-adjust: none;
      background: CanvasText;
    }
  }
</style>
