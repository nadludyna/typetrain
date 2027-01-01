<script lang="ts">
  // The keys of a round in the shape of the exercise: a ladder or a row.
  import { spots, type Step } from "../../core/basics";
  import Hands from "./Hands.svelte";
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

{#if step === "hands"}
  <div class="guide"><Hands next={line[at] ?? ""} /></div>
{/if}
<div class={["path appear", step, { ticked }]} style:--count={line.length} aria-hidden="true">
  {#if step === "ladder"}
    <svg viewBox="0 0 100 100" preserveAspectRatio="none">
      {#each places.slice(1) as to, i (i)}
        {const from = $derived(places[i])}
        {#if from}
          {const mid = $derived((from.x + to.x) * 50)}
          <path class={{ done: i < at }} d={`M${from.x * 100} ${from.y * 100} C${mid} ${from.y * 100} ${mid} ${to.y * 100} ${to.x * 100} ${to.y * 100}`} />
        {/if}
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
  @media (max-height: 39.99em) and (orientation: portrait) {
    .path {
      --h: 40px;
      --pad-y: 8px;
    }
  }
  .guide {
    position: absolute;
    inset: 12% auto 12% 0;
    width: 29%;
    display: grid;
    place-items: center;
    padding: 0 min(32px, 3.6cqw) 0 2.8%;
    border-right: 1px solid color-mix(in srgb, var(--groove) 55%, transparent);
  }
  .keys {
    inset: 0 1.5% 4px;
  }
  .hands {
    inset: 0 2% 4px 31%;
  }
  :is(.hands, .keys) {
    display: grid;
    grid-template-columns: repeat(var(--count), 1fr);
    place-items: center;
  }
  :is(.hands, .keys) .place {
    position: relative;
    inset: auto;
    translate: none;
    width: min(58px, 74%);
    height: min(58px, 10cqw, 58cqh);
  }
  @container (min-width: 555px) {
    :is(.hands, .keys) .place:not(:last-child)::after {
      content: "";
      position: absolute;
      left: calc(50% + 50cqw / var(--count));
      top: 50%;
      width: 7px;
      height: 7px;
      border-top: 2px solid var(--groove);
      border-right: 2px solid var(--groove);
      transform: translate(-65%, -50%) rotate(45deg);
    }
  }
  @container (max-width: 470px) {
    .guide { display: none; }
    .hands { left: 2%; }
  }
  @container (max-width: 650px) and (min-height: 185px) {
    .guide {
      display: grid;
      inset: 9% 0 46%;
      width: min(52%, 80cqh);
      margin: auto;
      padding: 0;
      border: 0;
    }
    .hands { inset: 54% 2% 5%; }
  }
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  path {
    fill: none;
    stroke: var(--groove);
    stroke-width: 2.5;
    vector-effect: non-scaling-stroke;
  }
  path.done {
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
