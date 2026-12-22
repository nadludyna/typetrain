<script lang="ts">
  // A line chart above the board: a line in the accent and the value of the point nearest the pointer. The large one has
  // a scale on the left, a dashed line to reach and a row under it. From the keyboard a chart is one tab stop and the
  // arrow keys move along its points.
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
    unit = "",
    mark = null,
    size = $bindable(),
    said,
    tip,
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
    ticks?: { value: number; y: number }[];
    /** the unit written with the scale's numbers */
    unit?: string;
    mark?: number | null;
    /** the room the chart got, in px: what it is drawn from is laid out to it */
    size: { width: number; height: number };
    /** a point in words, for a screen reader */
    said: (index: number) => string;
    /** the label of the point pointed at */
    tip: Snippet<[number]>;
    /** marks on the chart */
    over?: Snippet<[number | null]>;
    /** the row under the chart */
    foot?: Snippet;
  } = $props();

  let picked = $state<number | null>(null);
  const at = $derived(picked === null ? undefined : points[picked]);
  const last = $derived(points.length - 1);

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
  class="relative rounded-sm outline-offset-8 {small ? 'h-7 flex-none' : 'mt-2 min-h-0 flex-1 stacked:min-h-[92px]'}"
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
  <svg class="lines absolute inset-0 size-full overflow-visible" fill="none" stroke-linejoin="round" aria-hidden="true">
    {#if mark !== null}<line x1="0" x2={size.width} y1={mark} y2={mark} stroke="var(--faint)" stroke-dasharray="4 5" />{/if}
    {#if behind}<path d={behind} stroke="var(--behind)" stroke-width="1.5" />{/if}
    <path class="main" d={line} stroke="var(--accent-text)" stroke-width={small ? 2 : 3} stroke-linecap="round" />
    {#if at}<line x1={at.x} x2={at.x} y1="0" y2={size.height} stroke="var(--faint)" />{/if}
  </svg>
  {#each ticks as t (t.y)}<span class="absolute right-full -translate-y-1/2 pr-3 font-mono text-[13px] text-faint stacked:hidden" style:top="{t.y}px" aria-hidden="true">{t.value}{unit}</span>{/each}
  {@render over?.(picked)}
  {#if at && picked !== null}
    <span class="dot bg-ink" style:left="{at.x}px" style:top="{at.y}px"></span>
    <span
      class="pointer-events-none absolute z-10 flex -translate-y-full gap-3 rounded-lg bg-(--key) px-3 py-1.5 font-mono text-sm font-semibold whitespace-nowrap {edge(at.x / size.width)}"
      style:left="{at.x}px"
      style:top="{at.y - 12}px"
      data-point>{@render tip(picked)}</span
    >
  {/if}
</div>
{#if foot}<div class="relative mt-3 flex h-4 flex-none justify-between font-mono text-[13px] leading-none text-faint" aria-hidden="true">{@render foot()}</div>{/if}

<style>
  div > :global(.dot) {
    position: absolute;
    width: 11px;
    height: 11px;
    border-radius: 50%;
    translate: -50% -50%;
    pointer-events: none;
    box-shadow: 0 0 0 3px var(--paper);
  }
  .lines {
    --behind: color-mix(in srgb, var(--faint) 80%, var(--paper));
  }
  /* the system does not replace the colours of an svg */
  @media (forced-colors: active) {
    .lines > * {
      stroke: GrayText;
    }
    .lines > .main {
      stroke: CanvasText;
    }
    div > :global(.dot:is(.bg-ink, .bg-accent-text)) {
      forced-color-adjust: none;
      background: CanvasText;
      box-shadow: 0 0 0 3px Canvas;
    }
  }
</style>
