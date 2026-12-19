<script lang="ts">
  // One of the two hands beside the keyboard, seen from above as it rests on the home row: the left one as drawn, the
  // right one its mirror. A line drawing in the keys' own tones, so it sits with the board and does not compete with
  // it; the finger that types the next key wears its key's colour, the space bar's is the right
  // thumb. Nothing moves: a key only changes which finger is lit.
  import { app } from "../core/state.svelte";

  let { side, finger = "" }: { side: "left" | "right"; finger?: string } = $props();

  // each finger a rounded stroke from its root in the palm to its tip, as wide as the finger: pinky to index, then the
  // thumb, turned out from the palm. Drawn as strokes, every part has round ends and the outline is one smooth line.
  const FINGERS = [
    { root: [27, 70], tip: [17, 37], w: 11.5 },
    { root: [40, 64], tip: [35, 19], w: 13 },
    { root: [53, 62], tip: [53, 12], w: 13.5 },
    { root: [66, 64], tip: [70, 22], w: 13 },
    { root: [70, 88], tip: [92, 63], w: 14 },
  ] as const;
  const PALM = "M22 66C22 58 28 55 36 55H64C72 55 78 59 78 67V84C78 95 70 103 58 104H42C30 103 22 95 22 84Z";
  const EDGE = 1.5; // the outline's width, in the drawing's units

  // which part of this hand types the next key: 0 pinky .. 3 index, 4 the thumb, -1 none
  const ORDER = { left: ["lp", "lr", "lm", "li"], right: ["rp", "rr", "rm", "ri"] };
  const lit = $derived(finger === "th" ? (side === "right" ? 4 : -1) : ORDER[side].indexOf(finger));

  const dark = $derived(app.theme === "dark");
  // a letter key's top and its legend's tone: the hand is drawn in the board's own two
  const skin = $derived(dark ? "#1c1c20" : "#f4f3ef");
  const line = $derived(dark ? "#5a5a62" : "#b9b7ae");
  // the finger's colour as its keys wear it (Keyboard.svelte), on either page
  const color = $derived((finger && app.layout?.fingers[finger]?.color) || "");
</script>

<svg
  aria-hidden="true"
  data-hand={side}
  viewBox="8 4 92 104"
  class="block w-full overflow-visible {dark
    ? '[filter:drop-shadow(0_6px_14px_rgb(0_0_0/.45))]'
    : '[filter:drop-shadow(0_6px_14px_rgb(0_0_0/.12))]'}"
  style:transform={side === "right" ? "scale(-1, 1)" : undefined}
>
  <!-- the outline: every part drawn a line wider in the line's tone, then the skin over it, so only the hand's outer
       edge shows and none where a finger meets the palm -->
  <g stroke={line} stroke-linecap="round" fill={line}>
    {#each FINGERS as f, i (i)}
      <line x1={f.root[0]} y1={f.root[1]} x2={f.tip[0]} y2={f.tip[1]} stroke-width={f.w + EDGE * 2} />
    {/each}
    <path d={PALM} stroke-width={EDGE * 2} stroke-linejoin="round" />
  </g>
  <!-- the fingers, the one in use in its key's colour; the palm over their roots, so a lit finger ends where the palm's
       round edge crosses it -->
  {#each FINGERS as f, i (i)}
    <line data-finger-lit={i === lit || undefined} x1={f.root[0]} y1={f.root[1]} x2={f.tip[0]} y2={f.tip[1]} stroke={i === lit ? color : skin} stroke-width={f.w} stroke-linecap="round" />
  {/each}
  <path d={PALM} fill={skin} />
</svg>
