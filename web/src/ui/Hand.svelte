<script module lang="ts">
  // each finger, from the pinky to the index: where it stands and how high its tip is
  const FINGERS = [
    { finger: "p", x: 7, y: 25 },
    { finger: "r", x: 22, y: 12 },
    { finger: "m", x: 37, y: 7 },
    { finger: "i", x: 52, y: 15 },
  ];
  const PALM = "M0.5 48H58.5V66C58.5 76 51 82 41 82H18C8 82 0.5 76 0.5 66Z";
</script>

<script lang="ts">
  // A hand beside the exercise of Basics: one quiet shape, with the finger to press with in its colour.
  import { app } from "../core/state.svelte";

  let { right = false, lit = "" }: {
    /** the right hand: the left one in a mirror */
    right?: boolean;
    /** the finger to press with, by its code */
    lit?: string;
  } = $props();

  const side = $derived(right ? "r" : "l");
</script>

<svg viewBox="0 0 82 82" class:right aria-hidden="true">
  <path class="finger" class:lit={lit === "th"} d="M50 70 73 50" />
  {#each FINGERS as { finger, x, y } (finger)}
    <path class="finger" class:lit={lit === side + finger} style:--c={app.layout?.fingers[side + finger]?.color} d="M{x} {y}V56" />
  {/each}
  <path class="palm" d={PALM} />
</svg>

<style>
  svg {
    display: block;
    width: 104px;
    overflow: visible;
  }
  .right {
    transform: scaleX(-1);
  }
  .palm {
    fill: var(--palm);
  }
  .finger {
    fill: none;
    stroke: var(--palm);
    stroke-width: 13;
    stroke-linecap: round;
    transition: stroke 120ms var(--ease);
  }
  .lit {
    stroke: var(--c, var(--ink));
  }
  @media (forced-colors: active) {
    .palm {
      fill: GrayText;
    }
    .finger {
      stroke: GrayText;
    }
    .lit {
      stroke: Highlight;
    }
  }
</style>
