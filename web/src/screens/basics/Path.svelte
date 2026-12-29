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
        <line x1={(places[i]?.x ?? 0) * 100} y1={(places[i]?.y ?? 0) * 100} x2={to.x * 100} y2={to.y * 100} />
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
    --w: min(58px, 7cqw);
    --h: 46px;
    position: absolute;
    inset: calc(var(--h) / 2) calc(var(--w) / 2) calc(var(--h) / 2 + 5px);
    container-type: size;
  }
  @media (max-height: 39.99em) {
    .path {
      --h: 40px;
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
