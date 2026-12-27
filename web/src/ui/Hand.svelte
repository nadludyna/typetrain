<script module lang="ts">
  // each finger, from the pinky to the index, and how high its tip is
  const FINGERS = [
    { finger: "p", y: 20 },
    { finger: "r", y: 8 },
    { finger: "m", y: 0 },
    { finger: "i", y: 12 },
  ];
  const PALM = "M0 40H60V44C60 48 63 49 66 46L72.5 38.6A6.2 6.2 0 0 1 82 46.6L70 60C64 66 56 68 46 68H22A22 22 0 0 1 0 46Z";
</script>

<script lang="ts">
  // A hand beside the exercise of Basics, each finger in the colour of its keys. The one to press with is bright, the
  // others are dimmed. No finger moves, so none comes off the palm.
  import { app } from "../core/state.svelte";

  let { right = false, lit = "" }: {
    /** the right hand: the left one in a mirror */
    right?: boolean;
    /** the finger to press with, of this hand or of the other, by its code */
    lit?: string;
  } = $props();

  const side = $derived(right ? "r" : "l");
</script>

<svg viewBox="0 0 84 68" class:right class:points={lit} aria-hidden="true">
  {#each FINGERS as { finger, y }, i (finger)}
    <g class="finger" class:lit={lit === side + finger} style:--c={app.layout?.fingers[side + finger]?.color}>
      <path class="skin" d="M{16 * i} {y + 6}a6 6 0 0 1 12 0V41H{16 * i}Z" />
    </g>
  {/each}
  <path class="palm" d={PALM} />
  <path class="thumb" class:lit={lit === "th"} d="M66 54.6 77.2 42.6" />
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
  .skin {
    fill: var(--c);
  }
  /* on the light page the shade of the keys' lines (app.css, --open-side): the finger's own is too pale there */
  :global(:root[data-theme="light"]) .skin {
    fill: oklch(from var(--c) 0.6 calc(c * 0.95) h);
  }
  .finger {
    opacity: 0.85;
    transition: opacity 120ms var(--ease);
  }
  .points .finger {
    opacity: 0.4;
  }
  .points .lit {
    opacity: 1;
  }
  /* it has no colour, as the space bar */
  .thumb {
    fill: none;
    stroke: var(--ink);
    stroke-width: 12.4;
    stroke-linecap: round;
    opacity: 0;
    transition: opacity 120ms var(--ease);
  }
  @media (forced-colors: active) {
    .palm,
    .skin {
      fill: GrayText;
    }
    .lit .skin {
      fill: Highlight;
    }
    .thumb {
      stroke: Highlight;
    }
  }
</style>
