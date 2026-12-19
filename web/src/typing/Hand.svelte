<script lang="ts">
  // One of the two hands beside the keyboard, upright, as they lie on the home row: the left one as drawn, the right
  // one its mirror. The finger that types the next key wears its key's colour, fading into the palm; the space bar's
  // is the right thumb. Nothing moves: a key only changes which finger is lit.
  import { tone } from "../core/keys";
  import { app } from "../core/state.svelte";

  let { side, finger = "" }: { side: "left" | "right"; finger?: string } = $props();

  // the left hand, pinky to index: each finger's tip, where it joins the palm, and its half width at the base and the
  // tip. A finger is drawn from its base to its tip, so it stays on the hand.
  const SHAPE = [
    { tip: [17.95, 31.3], base: [22.8, 66], half: 6.2, r: 5.1 },
    { tip: [34, 18.7], base: [36.2, 60], half: 7, r: 5.7 },
    { tip: [50, 13.9], base: [50.5, 57.5], half: 7.3, r: 5.9 },
    { tip: [67.3, 21.3], base: [64.6, 60], half: 7, r: 5.7 },
  ] as const;
  const THUMB = "M63.5 82L64.8 45.1A6.1 6.1 0 0 1 77.2 45.1L78.5 82Z";
  const PALM =
    "M14.5 50C14.5 43 20 39.5 28 38.8C34 38.2 39.5 37.8 44.5 37.8C49.5 37.8 55 38.2 61 38.8C69 39.5 74.5 43 74.5 50C74.5 60 71 68 66 74L64 84H25L23 74C18 68 14.5 60 14.5 50Z";

  const f1 = (n: number) => n.toFixed(1);
  const p = (x: number, y: number) => `${f1(x)} ${f1(y)}`;
  // each finger drawn once: a band from its base on the palm to its round tip
  const PATHS = SHAPE.map(({ tip, base, half, r }) => {
    const a = Math.atan2(base[1] - tip[1], base[0] - tip[0]);
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    return `M${p(base[0] + nx * half, base[1] + ny * half)}L${p(tip[0] + nx * r, tip[1] + ny * r)}A${f1(r)} ${f1(r)} 0 0 1 ${p(tip[0] - nx * r, tip[1] - ny * r)}L${p(base[0] - nx * half, base[1] - ny * half)}Z`;
  });
  // which part of this hand types the next key: 0 pinky .. 3 index, 4 the thumb, -1 none
  const ORDER = { left: ["lp", "lr", "lm", "li"], right: ["rp", "rr", "rm", "ri"] };
  const lit = $derived(finger === "th" ? (side === "right" ? 4 : -1) : ORDER[side].indexOf(finger));
  const id = $derived(`hand-lit-${side}`);

  const dark = $derived(app.theme === "dark");
  // palm and fingers are one piece of skin: one tone, one outline round the whole hand, no seam where a finger joins
  // the palm
  const skin = $derived(dark ? "#26262c" : "#9a9aa2");
  const edge = $derived(dark ? "rgb(255 255 255/.16)" : "rgb(255 255 255/.75)");
  const rim = $derived(dark ? "rgb(255 255 255/.6)" : "rgb(0 0 0/.4)");
  const color = $derived.by(() => {
    const f = finger ? app.layout?.fingers[finger] : undefined;
    return f ? tone(f) : "";
  });
  const stroke = (i: number) => ({ stroke: lit === i ? rim : edge, width: (lit === i ? 1.6 : 1.2) * 2 });
</script>

<svg
  aria-hidden="true"
  data-hand={side}
  viewBox="10 6 82 86"
  class="block w-full overflow-visible [filter:drop-shadow(0_2px_3px_rgb(0_0_0/.35))]"
  style:transform={side === "right" ? "scale(-1, 1)" : undefined}
>
  <defs>
    <!-- the finger in use: its colour from the tip, fading into the skin before the palm -->
    <linearGradient {id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0.45" stop-color={color} />
      <stop offset="1" stop-color={skin} />
    </linearGradient>
  </defs>
  <!-- the outline first, every part stroked twice as wide as it shows: the fill over it hides the inner half, so only
       the hand's outer edge stays, and none where the parts meet -->
  {#each PATHS as d, i (i)}
    <path {d} fill="none" stroke={stroke(i).stroke} stroke-width={stroke(i).width} />
  {/each}
  <path transform="translate(0 6) rotate(48 71 66)" d={THUMB} fill="none" stroke={stroke(4).stroke} stroke-width={stroke(4).width} />
  <path transform="translate(0 6)" d={PALM} fill="none" stroke={edge} stroke-width="2.4" />
  {#each PATHS as d, i (i)}
    <path {d} fill={lit === i ? `url(#${id})` : skin} />
  {/each}
  <path transform="translate(0 6) rotate(48 71 66)" d={THUMB} fill={lit === 4 ? `url(#${id})` : skin} />
  <path transform="translate(0 6)" d={PALM} fill={skin} />
</svg>
