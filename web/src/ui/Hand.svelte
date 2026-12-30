<script module lang="ts">
  // The left hand in the units of the viewBox, from the pinky to the index finger: the middle of the finger's base, the
  // angle from upright, the length from base to tip centre, the tip radius and half the width at the base.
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
  // extends the thumb along its own axis into the palm so its masked fade blends softly without overlapping the index finger
  const THUMB_FILL =
    "M86.4 86.2L89.4 87.1C93 81.7 96.3 76 99.4 70.2A8.1 8.1 0 0 1 114.2 76.9C111.4 84.2 107.8 90.9 103.3 97.1L92.7 111.7L79.4 102.1Z";

  /** shape extends slightly past the knuckle so the gradient mask fades smoothly into the palm without a straight cut. */
  const shape = (long: number, tip: number, base: number, extra = 0) =>
    `M${-(base + extra * 0.02)} ${extra}L${-tip} ${-long}a${tip} ${tip} 0 0 1 ${2 * tip} 0L${base + extra * 0.02} ${extra}Z`;
</script>

<script lang="ts">
  // A hand beside the exercise of Basics, seen from above, as the user sees their own. One seamless silhouette: each
  // finger's colour fades smoothly into the palm through a mask, keeping CSS fills solid so colour transitions stay smooth
  // and themes work uniformly. Only colours change, nothing moves. For Space, both thumbs fade in with the ink.
  import { app } from "../core/state.svelte";

  let { right = false, lit = "" }: {
    /** the right hand: the left one in a mirror */
    right?: boolean;
    /** the finger to press with, of this hand or of the other, by its code */
    lit?: string;
  } = $props();

  const side = $derived(right ? "r" : "l");
  const uid = $props.id();
</script>

<svg viewBox="0 0 120 146" class={["hand", { right }]} aria-hidden="true">
  <defs>
    <clipPath id="{uid}-hand">
      <path d={PALM} />
      <path d={THUMB} />
      {#each FINGERS as { finger, x, y, turn, long, tip, base } (finger)}
        <path d={shape(long, tip, base)} transform="translate({x} {y}) rotate({turn})" />
      {/each}
    </clipPath>
    <!-- soft white-to-black fades in user space so each finger's solid CSS fill blends into the palm -->
    {#each FINGERS as { finger, long, tip } (finger)}
      {const active = $derived(lit === side + finger)}
      <linearGradient id="{uid}-g-{finger}" gradientUnits="userSpaceOnUse" x1="0" y1={-(long + tip)} x2="0" y2="14">
        <stop offset="0%" stop-color="#fff" stop-opacity={active ? 1 : 0.92} />
        <stop offset={active ? "62%" : "56%"} stop-color="#fff" stop-opacity={active ? 0.95 : 0.78} />
        <stop offset={active ? "84%" : "82%"} stop-color="#fff" stop-opacity={active ? 0.36 : 0.24} />
        <stop offset="100%" stop-color="#fff" stop-opacity="0" />
      </linearGradient>
      <mask id="{uid}-m-{finger}" maskUnits="userSpaceOnUse" x="-16" y={-(long + tip + 2)} width="32" height={long + tip + 20}>
        <rect x="-16" y={-(long + tip + 2)} width="32" height={long + tip + 20} fill="url(#{uid}-g-{finger})" />
      </mask>
    {/each}
    <linearGradient id="{uid}-g-th" gradientUnits="userSpaceOnUse" x1="112" y1="67" x2="88" y2="102">
      <stop offset="0%" stop-color="#fff" stop-opacity="1" />
      <stop offset="56%" stop-color="#fff" stop-opacity="0.95" />
      <stop offset="82%" stop-color="#fff" stop-opacity="0.3" />
      <stop offset="100%" stop-color="#fff" stop-opacity="0" />
    </linearGradient>
    <mask id="{uid}-m-th" maskUnits="userSpaceOnUse" x="76" y="60" width="44" height="58">
      <rect x="76" y="60" width="44" height="58" fill="url(#{uid}-g-th)" />
    </mask>
  </defs>
  <g clip-path="url(#{uid}-hand)">
    <rect class="palm" x="0" y="0" width="120" height="146" />
    <path class={["thumb", { out: lit === "th" }]} d={THUMB_FILL} mask="url(#{uid}-m-th)" />
    {#each FINGERS as { finger, x, y, turn, long, tip, base } (finger)}
      <g
        class={["finger hue", { lit: lit === side + finger }]}
        style:--c={app.layout?.fingers[side + finger]?.color}
        transform="translate({x} {y}) rotate({turn})"
      >
        <path d={shape(long, tip, base, 14)} mask="url(#{uid}-m-{finger})" />
      </g>
    {/each}
  </g>
</svg>

<style>
  .hand {
    display: block;
    height: 146px;
    /* fades out the wrist, slowly at first so that the start of the fade is not visible */
    mask-image: linear-gradient(#000 76%, rgb(0 0 0 / 0.78) 85%, rgb(0 0 0 / 0.22) 94%, transparent);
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
  .finger path {
    fill: var(--tint-face);
    transition: fill 120ms var(--ease);
  }
  .lit path {
    fill: var(--lit-face);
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
