<script lang="ts">
  // The two hands of the first exercise, each finger with the key it presses. They come up from behind the board, which
  // hides the lower part of the palms, so the fingers are big. The finger to press with stands up in its colour; one that
  // has pressed keeps its colour until the round ends.
  import { HOME, TOP } from "../../core/basics";
  import { app } from "../../core/state.svelte";
  import { THUMB, TRAINS } from "../../ui/Hand.svelte";

  let { line, at, ticked, wrong }: { line: string; at: number; ticked: boolean; wrong: string } = $props();

  // the fingers grow out of the palm, which lies over their ends
  const PALM = "M-3 44A8 8 0 0 1 5 36H55A8 8 0 0 1 63 44C63 48.5 65.5 48 67.5 45L72.5 38.6A6.2 6.2 0 0 1 82 46.6L70 60C64 66 56 68 46 68H22A25 25 0 0 1 -3 46Z";
  const WIDTH = 208; // of both hands, with the space between their thumbs
  const row = $derived([...line].some((ch) => TOP.includes(ch) && !HOME.includes(ch)) ? TOP : HOME);
  const now = $derived(ticked ? "" : (line[at] ?? ""));
  const typed = $derived(line.slice(0, at));
  const fingers = $derived(
    [0, 1].flatMap((right) =>
      TRAINS.map(({ y }, i) => {
        const x = 16 * i;
        return { ch: row[right ? row.length - 1 - i : i] ?? "", x: right ? WIDTH - x - 12 : x, y };
      }),
    ),
  );
  const colour = (ch: string) => app.layout?.fingers[app.layout.rows.flat().find((k) => k.char === ch)?.finger ?? ""]?.color;
</script>

<svg viewBox="-3 -8 {WIDTH + 6} 58" preserveAspectRatio="xMidYMin slice" class:ticked aria-hidden="true">
  {#each fingers as { ch, x, y }, i (`${x}`)}
    <g class="finger" class:now={ch === now} class:past={typed.includes(ch)} style:--c={colour(ch)} style:--i={i}>
      <path d="M{x} {y + 6}a6 6 0 0 1 12 0V46H{x}Z" />
      <text x={x + 6} y={y + 12.4}>{ch.toUpperCase()}</text>
    </g>
  {/each}
  {#each [`translate(0 0)`, `translate(${WIDTH} 0) scale(-1 1)`] as place (place)}
    <g transform={place}><path class="palm" d={PALM} /><path class="thumb" class:now={now === " "} class:past={typed.includes(" ")} d={THUMB} /></g>
  {/each}
  {#if wrong}<text class="wrong" x={WIDTH / 2} y="14">{wrong.toUpperCase()}</text>{/if}
</svg>

<style>
  /* they stand on the board's edge, over the gap above it, and are never as wide as the board */
  svg {
    position: absolute;
    bottom: calc(-1 * var(--kb-gap));
    left: 50%;
    height: min(100% + var(--kb-gap), 176px);
    aspect-ratio: 214 / 58;
    overflow: visible;
    translate: -50% 0;
  }
  .palm {
    fill: var(--palm);
  }
  .thumb {
    fill: none;
    stroke: var(--palm);
    stroke-width: 12.4;
    stroke-linecap: round;
    transition: stroke 120ms var(--ease);
  }
  .thumb.past {
    stroke: var(--sub);
  }
  .thumb.now {
    stroke: var(--ink);
  }
  .finger {
    transition: translate 140ms var(--ease);
  }
  .finger path {
    fill: color-mix(in oklab, var(--c) 30%, var(--paper));
    transition: fill 120ms var(--ease);
  }
  .finger.past path,
  .finger.now path {
    fill: var(--c);
  }
  .finger.now {
    translate: 0 -7px;
  }
  text {
    fill: var(--ink);
    font: 600 9px var(--font-ui);
    text-anchor: middle;
  }
  .finger.past text,
  .finger.now text {
    fill: var(--on-key);
  }
  .wrong {
    fill: var(--bad);
    font-size: 14px;
  }
  /* the round is through: a wave runs over the fingers */
  .ticked .finger {
    animation: hop 340ms calc(var(--i) * 22ms) var(--ease);
  }
  @keyframes hop {
    40% {
      translate: 0 -7px;
    }
  }
</style>
