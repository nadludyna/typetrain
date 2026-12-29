<script lang="ts">
  // One key of an exercise or a mini-game: it fills its parent. The key to press is whole in its finger's colour; one that
  // is behind steps back; one to fill from memory is a blank. In a game a key that is not to be pressed now is tinted
  // in it, as on the board. The wrong key pressed for it is written on its corner.
  import { fingerOf } from "../../core/keys";
  import { app } from "../../core/state.svelte";
  import { paced } from "../../typing/boardState.svelte";

  let { ch, past = false, lit = false, blank = false, here = false, sided = false, wrong = "" }: {
    ch: string;
    past?: boolean;
    lit?: boolean;
    blank?: boolean;
    /** the blank to fill now */
    here?: boolean;
    /** it is tinted in its finger's colour */
    sided?: boolean;
    wrong?: string;
  } = $props();

  const marked = paced(() => (wrong ? "wrong" : "")); // red on one spot, however fast right and wrong keys alternate
  const color = $derived(ch === " " ? "var(--key-plain)" : app.layout?.fingers[fingerOf(ch)]?.color);
</script>

<span class="key hue" class:past class:lit class:blank class:here class:sided style:--c={color}>
  {#if ch === " "}<svg class="space" viewBox="0 0 24 10"><path d="M2 2v5h20V2" /></svg>{:else}{blank ? "?" : ch.toUpperCase()}{/if}
</span>
{#if wrong && marked()}<b class="wrong">{wrong.toUpperCase()}</b>{/if}

<style>
  .key {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    border-radius: 11px;
    background: var(--open-face);
    box-shadow: 0 5px 0 var(--key-side);
    color: var(--ink);
    font: 600 var(--letter, 20px) var(--font-mono);
  }
  .key.past {
    background: var(--well);
    box-shadow: none;
    color: var(--faint);
    translate: 0 4px;
    animation: land 200ms var(--ease);
  }
  .key.sided {
    background: var(--tint-face);
    box-shadow: 0 5px 0 var(--tint-side);
    color: var(--tint);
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
  :global(:root[data-theme="light"]) .key:not(.lit, .blank, .sided) {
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
  .key.here {
    box-shadow: inset 0 0 0 2px var(--ink);
    color: var(--ink);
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
  /* the round is through: a wave runs over its keys, in the order of --i, which the parent gives */
  :global(.ticked) .key {
    animation: hop 340ms calc(var(--i, 0) * 20ms) var(--ease);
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
    .key:is(.past, .here) {
      border-color: CanvasText;
    }
    .key.lit {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
    }
  }
</style>
