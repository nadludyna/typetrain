<script lang="ts">
  // The keys of a round in the shape of the exercise: a roll, a ladder or a row.
  import { spots, type Step } from "../../core/basics";
  import Key from "./Key.svelte";

  let { step, line, at, ticked, wrong }: {
    step: Step;
    line: string;
    at: number;
    ticked: boolean;
    wrong: string;
  } = $props();

  const places = $derived(spots(step, line));
</script>

<div class={["path appear", step, { ticked }]} aria-hidden="true">
  {#if step !== "words"}
    <svg viewBox="0 0 100 100" preserveAspectRatio="none">
      {#each places.slice(1) as to, i (i)}
        <line class={{ done: i < at }} x1={(places[i]?.x ?? 0) * 100} y1={(places[i]?.y ?? 0) * 100} x2={to.x * 100} y2={to.y * 100} />
      {/each}
    </svg>
  {/if}
  {#each line as ch, i (i)}
    <span class="place" style:--x={places[i]?.x} style:--y={places[i]?.y} style:--i={i}>
      <Key {ch} past={i < at} lit={i === at && !ticked} wrong={i === at ? wrong : ""} />
    </span>
  {/each}
</div>

<style>
  /* its size is the way from the middle of the first key to the middle of the last one, so a place is a share of it */
  .path {
    --w: min(56px, 6.8cqw);
    --h: 46px;
    --pad-x: min(26px, 3.2cqw);
    --pad-y: min(14px, 10cqh);
    position: absolute;
    inset: calc(var(--h) / 2 + var(--pad-y)) calc(var(--w) / 2 + var(--pad-x)) calc(var(--h) / 2 + var(--pad-y) + 4px);
    container-type: size;
  }
  @media (max-height: 39.99em) {
    .path {
      --h: 40px;
      --pad-y: 8px;
    }
  }
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  line {
    stroke: var(--groove);
    stroke-width: 2;
    vector-effect: non-scaling-stroke;
    transition: stroke 160ms var(--ease);
  }
  line.done {
    stroke: color-mix(in srgb, var(--ink) 42%, var(--groove));
  }
  .place {
    position: absolute;
    top: calc(var(--h) / -2);
    left: calc(var(--w) / -2);
    width: var(--w);
    height: var(--h);
    translate: calc(var(--x) * 100cqw) calc(var(--y) * 100cqh);
  }
</style>
