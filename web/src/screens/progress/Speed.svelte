<script lang="ts">
  // The speed of the days with a round of one stage, each day as far from the next. The line shows where it goes (core/days.ts,
  // trend), and the pale dots around it are the days. What was reached stands under it, each thing tied to its day: a letter
  // learnt is a key in its finger's colour, a level of Reinforce has its name.
  import type { Day } from "../../core/api-types";
  import { curve, marksOf, noon, spread, ticks, trend } from "../../core/days";
  import { fingerColor } from "../../core/keys";
  import { dated, T } from "../../core/texts";
  import Card from "./Card.svelte";

  let { days, picked = $bindable(), card }: { days: Day[]; /** the day looked at, -1 for none */ picked: number; /** its numbers stand here */ card: boolean } = $props();

  // px from the middle of a mark to the next one
  const LETTER = 28;
  const LEVEL = 84;
  const DOTS = 6; // px between two days, the least with a dot for each

  let width = $state(0);
  let height = $state(0);
  const scale = $derived(ticks(days.map((d) => d.wpm)));
  const x = (day: number) => (days.length > 1 ? (width * day) / (days.length - 1) : width / 2);
  const y = (wpm: number) => height * (1 - (wpm - scale.low) / (scale.high - scale.low));
  const smooth = $derived(trend(days.map((d) => d.wpm)));
  const line = $derived(curve(smooth.map(y), x(0), x(1) - x(0)));
  const marks = $derived(marksOf(days));
  const places = $derived(spread(marks.map((m) => x(m.day)), marks.some((m) => m.level) ? LEVEL : LETTER, width));
  const first = $derived(days[0]);
  const last = $derived(days.length > 1 ? days.at(-1) : undefined);
  const day = $derived(days[picked]);
  const shown = $derived(picked < 0 ? days.length - 1 : picked);

  const aside = $derived(marks.some((m) => m.day === picked)); // the others step back beside what was reached that day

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
      <defs><linearGradient id="under-line" x1="0" x2="0" y1="0" y2="1"><stop class="over" offset="0" /><stop class="down" offset="1" /></linearGradient></defs>
      <path class="under-it" d="{line}V{height}H{x(0)}Z" />
      {#if picked >= 0}<line class="appear" y2={height} style:translate="{x(picked)}px" />{/if}
      {#each marks as m, i (i)}
        {const at = $derived(places[i])}
        {#if typeof at === "number"}
          <g class={["tie", m.letter ? "hue" : "level", { aside: aside && picked !== m.day }]} style:--c={m.letter ? fingerColor(m.letter) : undefined}>
            <path d="M{at} {height}L{x(m.day)} {y(smooth[m.day] ?? 0)}" />
          </g>
        {/if}
      {/each}
      {#if width / days.length >= DOTS}{#each days as d, i (d.date)}<circle class="each" cx={x(i)} cy={y(d.wpm)} r="2.5" />{/each}{/if}
      <path class="line" d={line} />
      {#each marks as m, i (i)}
        {#if typeof places[i] === "number"}<circle class={["at", m.letter ? "hue" : "level"]} style:--c={m.letter ? fingerColor(m.letter) : undefined} cx={x(m.day)} cy={y(smooth[m.day] ?? 0)} r="5" />{/if}
      {/each}
      <circle class="day" r="7" style:translate="{x(shown)}px {y(days[shown]?.wpm ?? 0)}px" />
    </svg>
    <!-- the mouse finds the nearest day anywhere over the chart; the arrow keys do the same (Progress.svelte) -->
    <div class="reach" role="presentation" onpointermove={point} onpointerleave={() => (picked = -1)}></div>
    {#if card && day}<Card {day} x={x(picked)} y={y(Math.max(day.wpm, smooth[picked] ?? 0)) - 18} {width} />{/if}
  </div>
  {#if marks.length}<div class="marks">
    {#each marks as m, i (i)}
      {const at = $derived(places[i])}
      {#if at !== null && at !== undefined}
        <span class={["mark", m.letter ? "hue" : "level", { aside: aside && picked !== m.day, up: picked === m.day }]} style:left="{at}px" role="presentation" onpointerenter={() => (picked = m.day)} onpointerleave={() => (picked = -1)} style:--c={m.letter ? fingerColor(m.letter) : undefined}>{m.letter ? m.letter.toUpperCase() : T.level.at(m.level)}</span>
      {/if}
    {/each}
  </div>{/if}
  <p class={["under", { one: !last }]}>
    {#if first}<span>{dated(noon(first.date))}</span>{/if}
    {#if last}<span>{dated(noon(last.date))}</span>{/if}
  </p>
</div>

<style>
  .speed {
    display: flex;
    height: 100%;
    flex-direction: column;
    gap: 10px;
    padding: calc(24px + 28px * var(--label)) 34px 14px calc(28px + 42px * var(--label));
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
    font-size: calc(var(--note) * var(--label));
    font-weight: 500;
    line-height: 1;
    translate: 0 -50%;
  }
  /* over the numbers it is the unit of */
  .unit {
    position: absolute;
    right: calc(100% + 14px);
    bottom: calc(100% + 18px);
    color: var(--sub);
    font-size: calc(var(--note) * var(--label));
    font-weight: 500;
    line-height: 1;
  }
  /* as the screen opens, and another stage: the line runs from its first day to its last */
  svg {
    position: absolute;
    inset: 0;
    overflow: visible;
    animation: run 420ms var(--ease);
  }
  @keyframes run {
    from {
      clip-path: inset(-20px 100% -20px -20px);
    }
    to {
      clip-path: inset(-20px);
    }
  }
  .line {
    fill: none;
    stroke: var(--good-round);
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .under-it {
    fill: url("#under-line");
  }
  stop {
    stop-color: var(--good-round);
  }
  .over {
    stop-opacity: 0.26;
  }
  .down {
    stop-opacity: 0.02;
  }
  line {
    stroke: var(--sub);
    stroke-width: 1.5;
    transition: translate 130ms var(--ease);
  }
  circle {
    fill: var(--ink);
    stroke: var(--tray);
    stroke-width: 3;
  }
  .day {
    transition: translate 130ms var(--ease);
  }
  /* one day */
  .each {
    fill: color-mix(in oklab, var(--good-round) 55%, var(--tray));
    stroke: none;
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
    justify-content: space-between;
    column-gap: 16px;
    color: var(--sub);
    font-size: calc(var(--note) * var(--label));
    font-weight: 500;
    line-height: calc(20px * var(--label));
  }
  .under.one {
    justify-content: center;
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
    font: 600 var(--note)/1 var(--font-mono);
    translate: -50% 0;
    transition:
      opacity 90ms var(--ease),
      translate 130ms var(--ease);
  }
  /* what was reached on the day looked at */
  .mark.up {
    translate: -50% -4px;
  }
  .mark.level {
    width: 78px;
    background: color-mix(in oklab, var(--good-round) 24%, var(--tray));
    color: var(--ink);
    font-family: var(--font-ui);
  }
  .aside {
    opacity: 0.25;
  }
  @media (forced-colors: active) {
    .mark {
      border: 1px solid CanvasText;
    }
  }
</style>
