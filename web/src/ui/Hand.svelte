<script module lang="ts">
  // from the pinky to the index finger: how high its tip is
  const FINGERS = [
    { finger: "p", y: 20 },
    { finger: "r", y: 8 },
    { finger: "m", y: 0 },
    { finger: "i", y: 12 },
  ];
  // the palm with its thumb, in one piece, and the thumb alone, as a stroke 12.4 wide with round ends
  const PALM = "M0 40H60V44C60 48 63 49 66 46L72.5 38.6A6.2 6.2 0 0 1 82 46.6L70 60C64 66 56 68 46 68H22A22 22 0 0 1 0 46Z";
  const THUMB = "M66 54.6 77.2 42.6";
</script>

<script lang="ts">
  // A hand beside the exercise of Basics: a palm with its thumb, and four fingers in the colours of their keys. The finger
  // to press with is bright and the rest step back; none of them moves. The space bar has no colour, so the thumb of
  // either hand comes out in the ink.
  import { app } from "../core/state.svelte";

  let { right = false, lit = "" }: {
    /** the right hand: the left one in a mirror */
    right?: boolean;
    /** the finger to press with, of this hand or of the other, by its code */
    lit?: string;
  } = $props();

  const side = $derived(right ? "r" : "l");
</script>

<svg viewBox="0 0 84 68" class="hand" class:right class:points={lit} aria-hidden="true">
  <path class="palm" d={PALM} />
  <path class="thumb" class:out={lit === "th"} d={THUMB} />
  {#each FINGERS as { finger, y }, i (finger)}
    <g class="finger" class:lit={lit === side + finger} style:--c={app.layout?.fingers[side + finger]?.color}>
      <path class="skin" d="M{16 * i} {y + 6}a6 6 0 0 1 12 0V37H{16 * i}Z" />
      <path class="nail" d="M{16 * i + 3} {y + 7}a3 3 0 0 1 6 0v2.5a1.5 1.5 0 0 1-1.5 1.5h-3a1.5 1.5 0 0 1-1.5-1.5Z" />
    </g>
  {/each}
</svg>

<style>
  .hand {
    display: block;
    height: 84px;
    overflow: visible;
  }
  .right {
    transform: scaleX(-1);
  }
  .finger,
  .thumb {
    transition: opacity 120ms var(--ease);
  }
  .palm {
    fill: var(--palm);
  }
  .thumb {
    fill: none;
    stroke: var(--ink);
    stroke-width: 12.4;
    stroke-linecap: round;
    opacity: 0;
  }
  .thumb.out {
    opacity: 1;
  }
  .skin {
    fill: var(--c);
  }
  /* on the light page the shade of the keys' lines (app.css, --open-side): the finger's own is too pale there */
  :global(:root[data-theme="light"]) .skin {
    fill: oklch(from var(--c) 0.58 calc(c * 0.95) h);
  }
  .nail {
    fill: var(--nail);
  }
  .finger {
    opacity: 0.8;
  }
  .points .finger {
    opacity: 0.4;
  }
  .points .lit {
    opacity: 1;
  }
</style>
