<script lang="ts">
  // The two hands beside the keyboard, seen from above, the left one on the left, the thumbs turned in: the finger
  // that types the next key in its finger's colour, as the key is, and the rest of the hand one calm tone. The space
  // bar lights the right thumb: one thumb shows it, either may press it. Nothing moves: a key only swaps which finger
  // is lit. The drawing is Basics' flat hands of old. Decorative: the key says the same to a screen reader.
  import type { Layout } from "../core/api-types";
  import { tone } from "../core/keys";
  import { app } from "../core/state.svelte";

  let { layout, finger = "", side }: { layout: Layout; finger?: string; side: "left" | "right" } = $props();

  // pinky to index, each [rotation, path], and the thumb, in a left hand's drawing; the right hand is it mirrored
  const FINGERS: [string, string][] = [
    ["rotate(-8 21 47)", "M14.8 60L15.9 25.1A5.1 5.1 0 0 1 26.1 25.1L27.2 60Z"],
    ["rotate(-3 35.5 41)", "M28.5 54L29.8 12.7A5.7 5.7 0 0 1 41.2 12.7L42.5 54Z"],
    ["", "M43.2 51.5L44.6 7.9A5.9 5.9 0 0 1 56.4 7.9L57.8 51.5Z"],
    ["rotate(4 65.5 41)", "M58.5 54L59.8 15.2A5.7 5.7 0 0 1 71.2 15.2L72.5 54Z"],
  ];
  const THUMB = "M63.5 82L64.8 45.1A6.1 6.1 0 0 1 77.2 45.1L78.5 82Z";
  const PALM =
    "M14.5 50C14.5 43 20 39.5 28 38.8C34 38.2 39.5 37.8 44.5 37.8C49.5 37.8 55 38.2 61 38.8C69 39.5 74.5 43 74.5 50C74.5 60 71 68 66 74L64 84H25L23 74C18 68 14.5 60 14.5 50Z";
  const IDS = { left: ["lp", "lr", "lm", "li"], right: ["rp", "rr", "rm", "ri"] };

  const dark = $derived(app.theme === "dark");
  // one calm tone, a step off the page, with an edge that keeps the fingers apart
  const skin = $derived(dark ? "#2a2a30" : "#d6d6da");
  const edge = $derived(dark ? "#4a4a52" : "#a9a9b1");
  const lit = (id: string) => (layout.fingers[id] ? tone(layout.fingers[id]) : undefined);
  const thumbLit = $derived(finger === "th" && side === "right");
</script>

<svg viewBox="0 -12 100 96" class="hands block h-auto w-full overflow-visible" style:scale={side === "right" ? "-1 1" : undefined} aria-hidden="true" data-hand={side}>
  <g transform="translate(0 6)" stroke={edge} stroke-width="1.2" stroke-linejoin="round">
    {#each FINGERS as [rot, path], i (i)}
      {@const id = IDS[side][i] ?? ""}
      {@const on = id === finger}
      <path transform={rot} d={path} fill={on ? lit(id) : skin} stroke={on ? lit(id) : edge} data-finger={id} data-on={on || undefined} />
    {/each}
    <path transform="rotate(48 71 66)" d={THUMB} fill={thumbLit ? lit("th") : skin} stroke={thumbLit ? lit("th") : edge} data-finger="th" data-on={thumbLit || undefined} />
    <!-- the palm over the fingers' roots, its edge only where it meets the page -->
    <path d={PALM} fill={skin} />
  </g>
</svg>
