<script lang="ts">
  // The keys of a round in the shape of the exercise: a roll, a mirror, a ladder, a row, or a row of blanks to fill from
  // memory. The key to press is whole in its finger's colour; the ones behind step back.
  import { spots, type Step } from "../../core/basics";
  import { fingerOf } from "../../core/keys";
  import { app } from "../../core/state.svelte";

  let { step, line, at, ticked, wrong, showing }: {
    step: Step;
    line: string;
    at: number;
    ticked: boolean;
    wrong: string;
    /** the key of a sequence being shown; under -1 it is the user's turn */
    showing: number;
  } = $props();

  const places = $derived(spots(step, line));
  const echo = $derived(step === "echo");
  // the two keys of a pair belong together, and one pair has no way to the next
  const ways = $derived(places.slice(1).flatMap((to, i) => (step === "mirror" && i % 2 ? [] : [{ from: places[i] ?? to, to }])));
  const paint = (ch: string) => (ch === " " ? "var(--key-plain)" : app.layout?.fingers[fingerOf(ch)]?.color);
</script>

<div class="path appear {step}" class:ticked aria-hidden="true">
  {#if !echo && step !== "words"}
    <svg viewBox="0 0 100 100" preserveAspectRatio="none">
      {#each ways as { from, to }, i (i)}
        <line x1={from.x * 100} y1={from.y * 100} x2={to.x * 100} y2={to.y * 100} />
      {/each}
    </svg>
  {/if}
  {#each line as ch, i (i)}
    {@const past = i < at}
    {@const lit = echo ? i === showing : i === at && !ticked}
    {@const blank = echo && !past && !lit}
    <span class="place" style:--x={places[i]?.x} style:--y={places[i]?.y}>
      <span class="key hue" class:past class:lit class:blank style:--c={paint(ch)} style:--i={i}>
        {#if ch === " "}<svg class="space" viewBox="0 0 24 10"><path d="M2 2v5h20V2" /></svg>{:else}{blank ? "?" : ch.toUpperCase()}{/if}
      </span>
      {#if wrong && i === at}<b class="wrong">{wrong.toUpperCase()}</b>{/if}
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
  /* four rows one over another: lower keys, so that a rail runs clear of the pair above it */
  .path.mirror {
    --h: 38px;
  }
  @media (max-height: 39.99em) {
    .path {
      --h: 40px;
    }
    .path.mirror {
      --h: 30px;
    }
  }
  .path.echo {
    --w: min(68px, 8cqw);
    --h: 58px;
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
  .key {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    border-radius: 11px;
    background: var(--open-face);
    box-shadow: 0 5px 0 var(--key-side);
    color: var(--ink);
    font: 600 20px var(--font-mono);
  }
  .key.past {
    background: var(--well);
    box-shadow: none;
    color: var(--faint);
    translate: 0 4px;
    animation: land 200ms var(--ease);
  }
  /* the same colour as the lit key on the board and the lit finger (ui/Hand.svelte) */
  .key.lit {
    background: var(--lit-face);
    box-shadow: 0 5px 0 var(--lit-side);
    color: var(--on-key);
  }
  /* the grey of the space bar: the formulas of .hue would tint it pink */
  .key.lit:has(.space) {
    --lit-face: var(--key-plain);
    --lit-side: color-mix(in srgb, var(--key-plain) 65%, #141417);
  }
  /* light theme: a waiting key is white and a pressed one grey, because --well is almost the page's own colour there */
  :global(:root[data-theme="light"]) .key:not(.lit, .blank) {
    background: var(--key);
  }
  :global(:root[data-theme="light"]) .key.past {
    background: var(--open-face);
  }
  .key.blank {
    background: none;
    box-shadow: inset 0 0 0 2px var(--ghost);
    color: var(--faint);
  }
  @keyframes land {
    from {
      translate: 0 0;
    }
    35% {
      translate: 0 8px;
    }
  }
  .wrong {
    position: absolute;
    z-index: 2;
    top: -14px;
    right: -14px;
    display: grid;
    min-width: 26px;
    height: 26px;
    place-items: center;
    border-radius: 8px;
    background: var(--bad);
    color: var(--paper);
    font: 600 15px var(--font-mono);
  }
  .space {
    position: static;
    width: 22px;
    height: 9px;
  }
  .space path {
    fill: none;
    stroke: currentColor;
    stroke-width: 2.4;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  /* the round is through: a wave runs over its keys */
  .ticked .key {
    animation: hop 340ms calc(var(--i) * 20ms) var(--ease);
  }
  @keyframes hop {
    40% {
      translate: 0 -9px;
    }
  }
  @media (forced-colors: active) {
    .key {
      border: 1px solid GrayText;
    }
    .key.past {
      border-color: CanvasText;
    }
    .key.lit {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
    }
  }
</style>
