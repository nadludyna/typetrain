<script module lang="ts">
  // from the pinky to the index finger: where its train ends
  export const TRAINS = [
    { finger: "p", y: 20 },
    { finger: "r", y: 8 },
    { finger: "m", y: 0 },
    { finger: "i", y: 12 },
  ];
  /** The palm with its thumb, in one piece, and the thumb alone, as a stroke 12.4 wide with round ends. */
  export const PALM = "M0 40H60V44C60 48 63 49 66 46L72.5 38.6A6.2 6.2 0 0 1 82 46.6L70 60C64 66 56 68 46 68H22A22 22 0 0 1 0 46Z";
  export const THUMB = "M66 54.6 77.2 42.6";
</script>

<script lang="ts">
  // The hands on the board: a palm with its thumb on the space bar's side, and four trains for its fingers, each in its
  // finger's colour. They say which finger types a key: that one's train stands out and has pulled ahead. The space bar
  // has no colour, so the thumb of either hand comes out in the ink.
  import { app } from "../core/state.svelte";

  let { right = false, points = false, lit = "", all = false }: {
    /** the right hand: the left one in a mirror */
    right?: boolean;
    /** one finger is pointed out, of this hand or of the other: the rest step back */
    points?: boolean;
    /** that finger, by its code */
    lit?: string;
    /** every key is whole in its finger's colour, and every train too */
    all?: boolean;
  } = $props();

  const side = $derived(right ? "r" : "l");
</script>

<svg viewBox="0 0 84 68" class="hand" class:right class:points class:all class:typing={app.calm} aria-hidden="true">
  <path class="palm" d={PALM} />
  <path class="thumb" class:out={lit === "th"} d={THUMB} />
  {#each TRAINS as { finger, y }, i (finger)}
    <g class="finger" class:lit={lit === side + finger} class:long={finger === "m"} style:--c={app.layout?.fingers[side + finger]?.color}>
      <path class="cars" d="M{16 * i} {y + 6}a6 6 0 0 1 12 0V37H{16 * i}Z" />
      <path class="window" d="M{16 * i + 3} {y + 7}a3 3 0 0 1 6 0v2.5a1.5 1.5 0 0 1-1.5 1.5h-3a1.5 1.5 0 0 1-1.5-1.5Z" />
    </g>
  {/each}
</svg>

<style>
  .hand {
    display: block;
    height: 44px;
    overflow: visible;
  }
  .right {
    transform: scaleX(-1);
  }
  .finger,
  .thumb {
    transition:
      translate 180ms var(--ease),
      opacity 180ms var(--ease);
  }
  /* a drawing is painted again on every frame of its motion, which is slow to do at every letter: while the user types the
     finger changes at once, as the key to press does */
  .typing :is(.finger, .thumb) {
    transition: none;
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
  .cars {
    fill: var(--c);
  }
  /* on the light page the shade of the keys' lines (app.css, --open-side): the finger's own is too pale there */
  :global(:root[data-theme="light"]) .hand:not(.all) .cars {
    fill: oklch(from var(--c) 0.58 calc(c * 0.95) h);
  }
  .window {
    fill: var(--windscreen);
  }
  .finger {
    opacity: 0.8;
  }
  .points .finger {
    opacity: 0.4;
  }
  .all .finger {
    opacity: 1;
  }
  /* on its key in the accent the fingers' colours would melt into it */
  .all :is(.cars, .palm) {
    stroke: var(--on-key);
    stroke-width: 2.5;
  }
  .points .lit {
    opacity: 1;
    translate: 0 -7px;
  }
  /* the longest one stays clear of the edge of its place */
  .points .lit.long {
    translate: 0 -4px;
  }
</style>
