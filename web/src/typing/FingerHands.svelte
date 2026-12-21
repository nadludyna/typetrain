<script lang="ts">
  // Two hands, seen from above as they lie on the keys, each finger in the colour its keys wear on the keyboard's map
  // of the fingers: which finger types which key, said in one look and no words. Drawn plain, a palm and five
  // rounded fingers, so it reads as a sign and not as a picture of a hand. The names go to a screen reader.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";

  // a left hand, pinky to index, then the thumb; the right one is its mirror
  const FINGERS = [
    { x: 6, top: 30 }, // pinky
    { x: 26, top: 10 }, // ring
    { x: 46, top: 2 }, // middle
    { x: 66, top: 14 }, // index
  ];
  const W = 16; // a finger's width
  const HANDS = [
    { side: "l", fingers: ["lp", "lr", "lm", "li"] },
    { side: "r", fingers: ["rp", "rr", "rm", "ri"] },
  ] as const;
  /** apart: the room between the hands, in px: the space bar's, when they stand by it, thumbs toward it */
  let { apart = 28 }: { apart?: number } = $props();
  const color = (f: string) => app.layout?.fingers[f]?.color ?? "var(--ghost)";
</script>

<div class="flex items-end" style:gap="{apart}px">
  {#each HANDS as hand (hand.side)}
    <svg viewBox="0 0 116 112" class="h-[70px] w-auto" class:mirror={hand.side === "r"} aria-hidden="true">
      <!-- the thumb grows out of the palm's inner side toward the space bar; the palm, drawn last, hides its root -->
      <rect x="66" y="44" width={W} height="54" rx={W / 2} transform="rotate(40 74 94)" fill={color("th")} />
      {#each FINGERS as f, i (i)}
        <rect x={f.x} y={f.top} width={W} height={72 - f.top} rx={W / 2} fill={color(hand.fingers[i] ?? "")} />
      {/each}
      <rect x="2" y="56" width="84" height="52" rx="22" class="palm" />
    </svg>
  {/each}
  <ul class="sr-only">
    {#each [...HANDS[0].fingers, ...HANDS[1].fingers, "th"] as f (f)}<li>{T.fingers[f]}</li>{/each}
  </ul>
</div>

<style>
  .mirror {
    scale: -1 1;
  }
  .palm {
    fill: var(--ghost);
  }
</style>
