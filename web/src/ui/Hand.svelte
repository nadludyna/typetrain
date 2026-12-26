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

  // from the pinky to the index finger: where its train ends
  const TRAINS = [
    { finger: "p", y: 20 },
    { finger: "r", y: 8 },
    { finger: "m", y: 0 },
    { finger: "i", y: 12 },
  ];
  const side = $derived(right ? "r" : "l");
</script>

<svg viewBox="0 0 78 68" class="hand" class:right class:points class:all class:typing={app.calm} aria-hidden="true">
  <g class="thumb" class:out={lit === "th"}
    ><g transform="translate(68.5 32.5) rotate(45)"><rect width="12" height="34" rx="6" /><path class="window" d="M3 7a3 3 0 0 1 6 0v2.5a1.5 1.5 0 0 1-1.5 1.5h-3a1.5 1.5 0 0 1-1.5-1.5Z" /></g></g
  >
  <path class="palm" d="M0 40h60v6A22 22 0 0 1 38 68H22A22 22 0 0 1 0 46Z" />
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
    height: 40px;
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
  .palm,
  .thumb {
    fill: var(--palm);
  }
  .thumb.out {
    fill: var(--ink);
    translate: 4px -4px;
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
    opacity: 0.65;
  }
  .points .finger {
    opacity: 0.3;
  }
  .all .finger {
    opacity: 1;
  }
  /* on its key in the accent the fingers' colours would melt into it */
  .all :is(.cars, .palm, .thumb rect) {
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
