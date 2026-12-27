<script lang="ts">
  // The keys of a round as the stops of a line, in the shape of the exercise: a roll, a mirror, a ladder, or a row of
  // blanks to fill from memory. The way behind is a whole rail, the way ahead only its sleepers, as on the space bar. The
  // ring is on the key to press and glides on to the next one.
  import { spots, type Step } from "../../core/basics";
  import { fingerColor, fingerOf } from "../../core/keys";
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
  const ways = $derived(places.slice(1).flatMap((to, i) => (step === "mirror" && i % 2 ? [] : [{ from: places[i] ?? to, to, end: i + 1 }])));
  const ring = $derived(ticked || showing > -2 ? undefined : places[at]);
  const paint = (ch: string) => (ch === " " ? "var(--key-plain)" : app.layout?.fingers[fingerOf(ch)]?.color);
</script>

<div class="path appear {step}" class:ticked aria-hidden="true">
  {#if !echo}
    <svg viewBox="0 0 100 100" preserveAspectRatio="none">
      {#each ways as { from, to, end } (end)}
        <line class:behind={at >= end} x1={from.x * 100} y1={from.y * 100} x2={to.x * 100} y2={to.y * 100} />
      {/each}
    </svg>
  {/if}
  {#each line as ch, i (i)}
    {@const past = i < at}
    {@const lit = echo ? i === showing : i === at && !ticked}
    {@const blank = echo && !past && !lit}
    <span class="place" style:--x={places[i]?.x} style:--y={places[i]?.y}>
      <span class="key" class:past class:lit class:blank style:--c={paint(ch)} style:--text={fingerColor(ch)} style:--i={i}>
        {#if ch === " "}<svg class="space" viewBox="0 0 24 10"><path d="M2 2v5h20V2" /></svg>{:else}{blank ? "?" : ch.toUpperCase()}{/if}
      </span>
      {#if wrong && i === at}<b class="wrong">{wrong.toUpperCase()}</b>{/if}
    </span>
  {/each}
  {#if ring}<span class="aim" class:bad={wrong} style:--x={ring.x} style:--y={ring.y}></span>{/if}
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
    stroke: var(--sleeper);
    stroke-width: 7;
    stroke-dasharray: 2 6;
    vector-effect: non-scaling-stroke;
  }
  .behind {
    stroke: var(--accent-line);
    stroke-width: 3;
    stroke-dasharray: none;
  }
  .place,
  .aim {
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
    background: var(--small-key);
    box-shadow: 0 5px 0 oklch(from var(--c) 0.6 calc(c * 0.8) h);
    color: var(--ink);
    font: 600 20px var(--font-mono);
  }
  .key.past {
    background: color-mix(in oklab, var(--c) 20%, var(--paper));
    box-shadow: none;
    color: var(--text);
    translate: 0 4px;
    animation: land 200ms var(--ease);
  }
  .key.lit {
    background: var(--c);
    box-shadow: 0 5px 0 oklch(from var(--c) 0.5 calc(c * 0.8) h);
    color: var(--on-key);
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
  .aim {
    z-index: 1;
    transition: translate 150ms var(--ease);
  }
  .aim::after {
    position: absolute;
    inset: -4px -4px -9px;
    border: 2px solid var(--accent-line);
    border-radius: 15px;
    content: "";
  }
  .aim.bad::after {
    border-color: var(--bad);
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
