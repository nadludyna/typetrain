<script lang="ts">
  // One key of an exercise: it fills its parent. The key to press is whole in its finger's colour; one that is behind
  // steps back. The wrong key pressed for it is written on its corner.
  import { fingerColor } from "../../core/keys";
  import { paced } from "../../core/calm.svelte";

  let { ch, past = false, lit = false, wrong = "" }: {
    ch: string;
    past?: boolean;
    lit?: boolean;
    wrong?: string;
  } = $props();

  // red on one spot, however fast right and wrong keys alternate
  const marked = paced(() => (wrong ? "wrong" : ""));
  const color = $derived(ch === " " ? "var(--key-plain)" : fingerColor(ch));
</script>

{#snippet symbol(key: string)}
  {#if key === " "}
    <svg class="space" viewBox="0 0 24 10"><path d="M2 2v5h20V2" /></svg>
  {:else}
    {key.toUpperCase()}
  {/if}
{/snippet}

<span class={["key hue", { past, lit }]} style:--c={color}>{@render symbol(ch)}</span>
{#if wrong && marked()}<b class="wrong">{@render symbol(wrong)}</b>{/if}

<style>
  .key {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    border-radius: 11px;
    background: var(--key);
    box-shadow:
      inset 0 1px 0 var(--key-edge),
      0 4px 0 var(--key-side);
    color: color-mix(in oklab, var(--ink) 74%, var(--key)); /* those to come step back behind the lit one */
    font: 600 calc(var(--say) * var(--label)) var(--font-mono);
  }
  .key.past {
    background: var(--well);
    box-shadow: none;
    color: var(--faint);
    animation: land 130ms var(--ease);
  }
  :global(:is(.hands, .keys)) .key {
    font-size: min(28px, 5cqw);
  }
  .key.past::after {
    content: "";
    position: absolute;
    top: 3px;
    right: 3px;
    width: 9px;
    height: 5px;
    border: solid var(--sub);
    border-width: 0 0 2px 2px;
    transform: rotate(-45deg);
  }
  /* the same colour as the lit key on the board */
  .key.lit {
    background: var(--lit-face);
    box-shadow:
      0 4px 0 var(--lit-side),
      0 0 0 4px color-mix(in srgb, var(--lit-face) 18%, transparent);
    color: var(--on-key);
  }
  :global(:root[data-theme="light"]) .key.lit {
    box-shadow:
      inset 0 0 0 2px var(--lit-side),
      0 4px 0 var(--lit-side),
      0 0 0 4px color-mix(in srgb, var(--lit-face) 18%, transparent);
  }
  /* the grey of the space bar: the formulas of .hue would tint it pink */
  .key.lit:has(.space) {
    --lit-face: var(--key-plain);
    --lit-side: color-mix(in srgb, var(--key-plain) 65%, #141417);
  }
  @keyframes land {
    35% {
      translate: 0 4px;
    }
  }
  .wrong {
    position: absolute;
    z-index: 2;
    top: -9px;
    right: -7px;
    display: grid;
    min-width: 26px;
    height: 26px;
    place-items: center;
    border-radius: 8px;
    background: var(--bad);
    color: var(--paper);
    font: 600 var(--note) var(--font-mono);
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
    animation: hop 260ms calc(var(--i, 0) * 14ms) var(--ease);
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
