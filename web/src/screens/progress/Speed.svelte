<script lang="ts">
  // The speed of every day with a round, as a line, each day as far from the next. What was reached stands on
  // its lower edge, each thing tied to the line at its day: a letter learnt is a key in its finger's colour, a level of
  // Reinforce its number in a ring. Under them stand the dates the line goes from and to, so nobody reads the months of the
  // calendar into it, and between the dates what the marks are.
  import type { Day } from "../../core/api-types";
  import { marksOf, noon, spread, ticks } from "../../core/days";
  import { fingerColor } from "../../core/keys";
  import { dated, T } from "../../core/texts";

  let { days, picked = $bindable() }: { days: Day[]; /** the day looked at, -1 for none */ picked: number } = $props();

  const MARK = 28; // px from the middle of a mark to the next one

  let width = $state(0);
  let height = $state(0);
  const scale = $derived(ticks(days.map((d) => d.wpm)));
  const x = (day: number) => (days.length > 1 ? (width * day) / (days.length - 1) : width / 2);
  const y = (wpm: number) => height * (1 - (wpm - scale.low) / (scale.high - scale.low));
  const line = $derived(days.map((d, i) => `${x(i)},${y(d.wpm)}`).join(" "));
  const marks = $derived(marksOf(days));
  const places = $derived(spread(marks.map((m) => x(m.day)), MARK, width));
  const first = $derived(days[0]);
  const last = $derived(days.length > 1 ? days.at(-1) : undefined);
  const shown = $derived(picked < 0 ? days.length - 1 : picked);

  function point(e: PointerEvent & { currentTarget: HTMLElement }) {
    const box = e.currentTarget.getBoundingClientRect();
    const at = ((e.clientX - box.left) / box.width) * (days.length - 1);
    picked = Math.min(Math.max(Math.round(at), 0), days.length - 1);
  }
</script>

<div class="speed" role="img" aria-label={T.progress.speed}>
  <div class="plot" bind:clientWidth={width} bind:clientHeight={height}>
    {#each scale.at as wpm (wpm)}
      <i class="rule" style:top="{y(wpm)}px"></i><span class="tick" style:top="{y(wpm)}px">{wpm}</span>
    {/each}
    <span class="unit">{T.live.wpm}</span>
    <svg {width} {height}>
      {#if picked >= 0}<line x1={x(picked)} x2={x(picked)} y1="0" y2={height} />{/if}
      {#each marks as m, i (i)}
        {const at = $derived(places[i])}
        {#if typeof at === "number"}
          <g class={["tie", m.letter ? "hue" : "level", { aside: picked >= 0 && picked !== m.day }]} style:--c={m.letter ? fingerColor(m.letter) : undefined}>
            <path d="M{at} {height}L{x(m.day)} {y(days[m.day]?.wpm ?? 0)}" />
          </g>
        {/if}
      {/each}
      <polyline points={line} />
      {#each marks as m, i (i)}
        {#if typeof places[i] === "number"}<circle class={["at", m.letter ? "hue" : "level"]} style:--c={m.letter ? fingerColor(m.letter) : undefined} cx={x(m.day)} cy={y(days[m.day]?.wpm ?? 0)} r="5" />{/if}
      {/each}
      <circle cx={x(shown)} cy={y(days[shown]?.wpm ?? 0)} r="6" />
    </svg>
    <!-- the mouse finds the nearest day anywhere over the chart; the arrow keys do the same (Progress.svelte) -->
    <div class="reach" role="presentation" onpointermove={point} onpointerleave={() => (picked = -1)}></div>
  </div>
  {#if marks.length}<div class="marks">
    {#each marks as m, i (i)}
      {const at = $derived(places[i])}
      {#if at !== null && at !== undefined}
        <span class={["mark", m.letter ? "hue" : "level", { aside: picked >= 0 && picked !== m.day }]} style:left="{at}px" role="presentation" onpointerenter={() => (picked = m.day)} onpointerleave={() => (picked = -1)} style:--c={m.letter ? fingerColor(m.letter) : undefined}>{m.letter ? m.letter.toUpperCase() : m.level}</span>
      {/if}
    {/each}
  </div>{/if}
  <p class="under">
    {#if first && last}<span>{dated(noon(first.date))}</span>{/if}
    {#if marks.length}<span class="what">{T.progress.reached(marks.some((m) => m.letter), marks.some((m) => m.level))}</span>{/if}
    {#if first && last}<span>{dated(noon(last.date))}</span>{/if}
  </p>
</div>

<style>
  .speed {
    display: flex;
    height: 100%;
    flex-direction: column;
    gap: 10px;
    padding: 26px 14px 0 44px;
  }
  .plot {
    position: relative;
    min-height: 0;
    flex: 1;
  }
  .rule {
    position: absolute;
    inset-inline: 0;
    height: 1px;
    background: var(--ghost);
    opacity: 0.6;
  }
  .tick {
    position: absolute;
    right: calc(100% + 14px);
    color: var(--sub);
    font-size: calc(15px * var(--label));
    font-weight: 500;
    line-height: 1;
    translate: 0 -50%;
  }
  /* over the numbers it is the unit of */
  .unit {
    position: absolute;
    right: calc(100% + 14px);
    bottom: calc(100% + 12px);
    color: var(--sub);
    font-size: calc(13px * var(--label));
    font-weight: 500;
    line-height: 1;
  }
  svg {
    position: absolute;
    inset: 0;
    overflow: visible;
  }
  polyline {
    fill: none;
    stroke: var(--accent-line);
    stroke-width: 2.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  line {
    stroke: var(--faint);
    stroke-width: 1;
  }
  circle {
    fill: var(--accent-line);
    stroke: var(--paper);
    stroke-width: 3;
  }
  .reach {
    position: absolute;
    inset: -8px -14px;
  }
  /* from a mark to the line, at its day */
  .tie path {
    fill: none;
    stroke: var(--lit-face);
    stroke-width: 1.5;
    opacity: 0.45;
  }
  .tie.level path {
    stroke: var(--good-round);
  }
  .at {
    fill: var(--lit-face);
  }
  .at.level {
    fill: var(--good-round);
  }
  .under {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    justify-content: space-between;
    column-gap: 16px;
    color: var(--sub);
    font-size: calc(14px * var(--label));
    font-weight: 500;
    line-height: calc(18px * var(--label));
  }
  .marks {
    position: relative;
    height: 24px;
    flex: none;
  }
  .mark {
    position: absolute;
    display: grid;
    width: 24px;
    height: 24px;
    place-items: center;
    border-radius: 7px;
    background: var(--lit-face);
    color: var(--on-key);
    font: 600 13px/1 var(--font-mono);
    translate: -50% 0;
    transition: opacity 90ms var(--ease);
  }
  .mark.level {
    border-radius: 50%;
    background: none;
    box-shadow: inset 0 0 0 2px var(--good-round);
    color: var(--ink);
  }
  .aside {
    opacity: 0.25;
  }
  /* a narrow window: what the marks are under the dates */
  @container (max-width: 560px) {
    .what {
      width: 100%;
      order: 1;
    }
  }
  @media (forced-colors: active) {
    .mark {
      border: 1px solid CanvasText;
    }
  }
</style>
