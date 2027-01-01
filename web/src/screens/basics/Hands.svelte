<script lang="ts">
  // A view from above, thumbs in the middle. Both thumbs can press Space.
  import { fingerColor, fingerOf } from "../../core/keys";
  import { paced } from "../../core/calm.svelte";

  let { next }: { next: string } = $props();
  const active = paced(() => fingerOf(next));
  const fingers = [
    { id: "p", x: 4, y: 29 },
    { id: "r", x: 20, y: 12 },
    { id: "m", x: 36, y: 4 },
    { id: "i", x: 52, y: 14 },
  ];
</script>

<svg class="hue" viewBox="0 0 200 112" aria-hidden="true" style:--c={fingerColor(next)} style:--finger={next === " " ? "var(--ink)" : "var(--lit-face)"}>
  {#each ["l", "r"] as side (side)}
    <g transform={side === "r" ? "translate(200 0) scale(-1 1)" : undefined}>
      <path d="M4 57 H65 V70 L79 52 Q84 46 90 51 Q95 55 91 62 L72 91 Q62 106 47 106 H30 Q4 106 4 77Z" />
      {#each fingers as f (f.id)}
        <rect class={{ active: active() === side + f.id }} x={f.x} y={f.y} width="13" height={65 - f.y} rx="6.5" />
      {/each}
      <path class={{ active: active() === "th" }} d="M65 70 L79 52 Q84 46 90 51 Q95 55 91 62 L76 84 Q71 91 65 86 Q59 81 65 70Z" />
    </g>
  {/each}
</svg>

<style>
  svg {
    width: 100%;
    max-height: 100%;
    fill: color-mix(in srgb, var(--ink) 23%, var(--tray));
  }
  .active {
    fill: var(--finger);
  }
  @media (forced-colors: active) {
    svg { fill: GrayText; }
    .active { fill: Highlight; }
  }
</style>
