<script module lang="ts">
  // The left hand in the units of the viewBox, from the pinky to the index finger: the middle of the finger's straight
  // base, at the higher of the two gaps beside it; the angle from upright; the length from the base to the centre of the
  // round tip; the radius at the tip and half the width at the base
  const FINGERS = [
    { finger: "p", x: 16.8, y: 68.6, turn: -9.5, long: 34.6, tip: 6.9, base: 7.5 },
    { finger: "r", x: 35.2, y: 58.2, turn: -4, long: 42.1, tip: 7.4, base: 8.1 },
    { finger: "m", x: 55, y: 57.6, turn: 0, long: 49, tip: 7.6, base: 8.3 },
    { finger: "i", x: 74.9, y: 61.7, turn: 4.5, long: 44.9, tip: 7.4, base: 8.2 },
  ];
  // the wrist, the palm and the skin between the fingers; it goes a little way under the base of each finger and of the
  // thumb, so that no line shows between them
  const PALM =
    "M26 146V140C26 125 15.4 113 11.3 81.7L9.4 69.3L24.1 66.8L24.2 67.4A1.7 1.7 0 0 0 27.6 66.8L27.2 58.1L43.2 57L43.3 57.6A1.7 1.7 0 0 0 46.7 57.6V57H63.3L63.4 60.7A1.7 1.7 0 0 0 66.7 61.1L66.8 60.5L83.1 61.8L83 64.7C82 80 83.4 87.6 87.6 87.6C88.7 87.6 89.8 86.9 90.9 85.7L104.1 95.9C101.2 100.2 97.8 104.1 94 107.7C84.6 115.5 78.5 126 78.5 140V146Z";
  const THUMB = "M89.4 87.1C93 81.7 96.3 76 99.4 70.2A8.1 8.1 0 0 1 114.2 76.9C111.4 84.2 107.8 90.9 103.3 97.1Z";

  /** shape is a finger with the middle of its base at 0,0: straight sides and a round tip. */
  const shape = (long: number, tip: number, base: number) =>
    `M${-base} 0L${-tip} ${-long}a${tip} ${tip} 0 0 1 ${2 * tip} 0L${base} 0Z`;
</script>

<script lang="ts">
  // A hand beside the exercise of Basics, seen from above, as the user sees their own. It shows the finger to press with:
  // that finger has the colour of the lit key, the others are whole in a muted shade of their own. Only colours change,
  // nothing moves. The space bar has no colour, so for it the thumbs of both hands are filled with the ink.
  import { app } from "../core/state.svelte";

  let { right = false, lit = "" }: {
    /** the right hand: the left one in a mirror */
    right?: boolean;
    /** the finger to press with, of this hand or of the other, by its code */
    lit?: string;
  } = $props();

  const side = $derived(right ? "r" : "l");
</script>

<svg viewBox="0 0 120 146" class={["hand", { right }]} aria-hidden="true">
  <path class="palm" d={PALM} />
  <path class={["thumb", { out: lit === "th" }]} d={THUMB} />
  {#each FINGERS as { finger, x, y, turn, long, tip, base } (finger)}
    <g
      class={["finger hue", { lit: lit === side + finger }]}
      style:--c={app.layout?.fingers[side + finger]?.color}
      transform="translate({x} {y}) rotate({turn})"
    >
      <path d={shape(long, tip, base)} />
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
  /* light theme: the lit colour is about as light as the hand, so the finger has an edge, as the lit key has a dark side.
     The stroke is always there: a finger may not change its size */
  .finger path {
    fill: color-mix(in srgb, var(--lit-face) 45%, var(--palm));
    stroke: transparent;
    stroke-width: 2.2;
    stroke-linejoin: round;
    transition:
      fill 120ms var(--ease),
      stroke 120ms var(--ease);
  }
  .lit path {
    fill: var(--lit-face);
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
    .finger path {
      fill: var(--palm); /* the fingers have no colours here: only the one to press with stands out */
    }
    .lit path {
      fill: Highlight;
    }
    .thumb.out {
      fill: Highlight;
    }
  }
</style>
