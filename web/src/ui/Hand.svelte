<script module lang="ts">
  // The left hand in the units of the viewBox, from the pinky to the index finger: the position of the knuckle, the angle
  // from upright, the length from the knuckle to the centre of the round tip, and the radius at the tip and at the knuckle
  const FINGERS = [
    { finger: "p", x: 17.8, y: 74.4, turn: -9.5, long: 40.4, tip: 6.9, knuckle: 7.6 },
    { finger: "r", x: 35.8, y: 66.2, turn: -4, long: 50.2, tip: 7.4, knuckle: 8.2 },
    { finger: "m", x: 55, y: 63.6, turn: 0, long: 55, tip: 7.6, knuckle: 8.4 },
    { finger: "i", x: 74.6, y: 66, turn: 4.5, long: 49.2, tip: 7.4, knuckle: 8.3 },
  ];
  // the wrist, the palm and the skin between the fingers; the outline meets the sides of the fingers and of the thumb
  const PALM =
    "M26 146V140C26 125 15.4 113 11.3 81.7L10.3 75.7L24.2 67.4A1.7 1.7 0 0 0 27.6 66.8L43.3 57.6A1.7 1.7 0 0 0 46.7 57.6L63.4 60.7A1.7 1.7 0 0 0 66.7 61.1L83 64.7C82 80 83.4 87.6 87.6 87.6C91.6 87.6 95 78.6 99.4 70.2L100 100L94 107.6C84.6 115.5 78.5 126 78.5 140V146Z";
  const THUMB =
    "M77.5 102.8C86.2 92.8 93.3 81.9 99.4 70.2A8.1 8.1 0 0 1 114.2 76.9C108.6 91.4 99.8 104 87.3 113.3A7.2 7.2 0 0 1 77.5 102.8Z";

  /** shape is a finger with its knuckle at 0,0: two round ends of different size and straight sides. */
  const shape = (long: number, tip: number, knuckle: number) =>
    `M${-knuckle} 0L${-tip} ${-long}a${tip} ${tip} 0 0 1 ${2 * tip} 0L${knuckle} 0a${knuckle} ${knuckle} 0 0 1 ${-2 * knuckle} 0Z`;
</script>

<script lang="ts">
  // A hand beside the exercise of Basics, seen from above, as the user sees their own. It shows the finger to press with:
  // that finger is filled with the colour of the lit key, the others only have a muted tip. Only colours change, nothing
  // moves. The space bar has no colour, so for it the thumbs of both hands are filled with the ink.
  import { app } from "../core/state.svelte";

  let { right = false, lit = "" }: {
    /** the right hand: the left one in a mirror */
    right?: boolean;
    /** the finger to press with, of this hand or of the other, by its code */
    lit?: string;
  } = $props();

  const id = $props.id();
  const side = $derived(right ? "r" : "l");
</script>

<svg viewBox="0 0 120 146" class="hand" class:right aria-hidden="true">
  <path class="palm" d={PALM} />
  <path class="thumb" class:out={lit === "th"} d={THUMB} />
  {#each FINGERS as { finger, x, y, turn, long, tip, knuckle } (finger)}
    <g
      class="finger hue"
      class:lit={lit === side + finger}
      style:--c={app.layout?.fingers[side + finger]?.color}
      transform="translate({x} {y}) rotate({turn})"
    >
      <!-- the tip's colour, down to the first joint; the edge is an arc -->
      <radialGradient id="{id}-{finger}" gradientUnits="userSpaceOnUse" cx="0" cy={1.7 * tip - 14 - long} r="14">
        <stop class="tip" offset=".94" />
        <stop offset="1" />
      </radialGradient>
      <path d={shape(long, tip, knuckle)} fill="url(#{id}-{finger})" />
    </g>
  {/each}
</svg>

<style>
  .hand {
    display: block;
    height: 146px;
    /* fades out the wrist, slowly at first so that the start of the fade is not visible */
    mask-image: linear-gradient(#000 78%, rgb(0 0 0 / 0.8) 86%, rgb(0 0 0 / 0.25) 95%, transparent);
  }
  .right {
    transform: scaleX(-1);
  }
  .palm,
  .thumb {
    fill: var(--palm);
  }
  .thumb {
    transition: fill 120ms var(--ease);
  }
  .thumb.out {
    fill: var(--ink);
  }
  stop {
    stop-color: var(--palm);
    transition: stop-color 120ms var(--ease);
  }
  .tip {
    stop-color: color-mix(in srgb, var(--lit-face) 56%, var(--palm));
  }
  .lit stop {
    stop-color: var(--lit-face);
  }
  /* light theme: the lit colour is about as light as the hand, so the finger has an edge, as the lit key has a dark side.
     The stroke is always there: a finger may not change its size */
  .finger path {
    stroke: transparent;
    stroke-width: 2.2;
    transition: stroke 120ms var(--ease);
  }
  @media (forced-colors: none) {
    :global(:root[data-theme="light"]) .lit path {
      stroke: var(--lit-side);
    }
  }
  /* smaller in a low window, and where the hands take width from the exercise: below the breakpoint in Basics.svelte */
  @media (max-height: 39.99em), (max-width: 76.99em) {
    .hand {
      height: 112px;
    }
  }
  @media (forced-colors: active) {
    .hand {
      --palm: color-mix(in srgb, GrayText 50%, Canvas);
      forced-color-adjust: none;
    }
    .tip {
      stop-color: GrayText;
    }
    .lit stop {
      stop-color: Highlight;
    }
    .thumb.out {
      fill: Highlight;
    }
  }
</style>
