<script lang="ts">
  // The hands on the board: four trains side by side, as long as the fingers of a hand, each in its finger's colour. They
  // say which finger types a key: that one's train stands out and has pulled ahead.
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

  // from the pinky to the index finger: where its train ends, on a grid of 64
  const TRAINS = [
    { finger: "p", y: 20 },
    { finger: "r", y: 8 },
    { finger: "m", y: 0 },
    { finger: "i", y: 12 },
  ];
  const side = $derived(right ? "r" : "l");
</script>

<svg viewBox="0 0 60 64" class="hand" class:right class:points class:all class:typing={app.calm} aria-hidden="true">
  {#each TRAINS as { finger, y }, i (finger)}
    <g class:lit={lit === side + finger} style:--c={app.layout?.fingers[side + finger]?.color}>
      <path class="cars" d="M{16 * i} {y + 6}a6 6 0 0 1 12 0V41a3 3 0 0 1-3 3h-6a3 3 0 0 1-3-3ZM{16 * i + 3} 48h6a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-6a3 3 0 0 1-3-3V51a3 3 0 0 1 3-3Z" />
      <path class="window" d="M{16 * i + 3} {y + 7}a3 3 0 0 1 6 0v2.5a1.5 1.5 0 0 1-1.5 1.5h-3a1.5 1.5 0 0 1-1.5-1.5Z" />
    </g>
  {/each}
</svg>

<style>
  .hand {
    display: block;
    height: 42px;
    overflow: visible;
  }
  .right {
    transform: scaleX(-1);
  }
  g {
    transition:
      translate 180ms var(--ease),
      opacity 180ms var(--ease);
  }
  /* a drawing is painted again on every frame of its motion, which is slow to do at every letter: while the user types the
     finger changes at once, as the key to press does */
  .typing g {
    transition: none;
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
  g {
    opacity: 0.65;
  }
  .points g {
    opacity: 0.3;
  }
  .all g {
    opacity: 1;
  }
  .points .lit {
    opacity: 1;
    translate: 0 -7px;
  }
  /* the longest one stays clear of the edge of its place */
  .points .lit:nth-child(3) {
    translate: 0 -4px;
  }
</style>
