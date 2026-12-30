<script lang="ts">
  // The small picture of a step, the keys of one of its rounds as they stand in the exercise, or of Learn, letters that
  // open one by one. Each key is in its finger's colour.
  import { HOME, spots, type Step } from "../../core/basics";
  import { fingerOf } from "../../core/keys";
  import { app } from "../../core/state.svelte";

  let { of }: { of: Step | "learn" } = $props();

  const KEYS: Record<Step, string> = { hands: HOME.replace(" ", ""), wave: HOME, ladder: "frfvfdedcd", words: "learn" };
  const LETTERS = [..."saldfe"]; // those that Learn begins with
  const [W, H] = [112, 40]; // from the middle of the first key to the middle of the last one
  const color = (ch: string) => (ch === " " ? "var(--key-plain)" : app.layout?.fingers[fingerOf(ch)]?.color);
  const keys = $derived(
    of === "learn"
      ? []
      : spots(of, KEYS[of]).map(({ x, y }, i) => ({
          // a word stands closer together than its picture is wide: here it fills it
          x: (of === "words" ? i / (KEYS[of].length - 1) : x) * W,
          y: y * H,
          color: color(KEYS[of][i] ?? ""),
        })),
  );
  const size = $derived(of === "words" ? 18 : 10);
</script>

<svg viewBox={of === "learn" ? "-5 6 192 28" : `${of === "words" ? -9 : -5} -9 ${W + 18} ${H + 18}`} preserveAspectRatio="xMinYMid meet" fill="none" aria-hidden="true">
  {#if of !== "words"}<polyline points={keys.map(({ x, y }) => `${x},${y}`).join(" ")} />{/if}
  {#each keys as { x, y, color }, i (i)}
    <rect class="hue" style:--c={color} x={x - size / 2} y={y - size / 2} width={size} height={size} rx={size * 0.28} />
  {/each}
  {#if of === "learn"}
    {#each LETTERS as ch, i (ch)}
      <rect class="hue" style:--c={color(ch)} x={i * 28 - 5} y="9" width="22" height="22" rx="6" />
      <text x={i * 28 + 6} y="24" text-anchor="middle">{ch.toUpperCase()}</text>
    {/each}
    <rect class="next" x="163.75" y="9.75" width="20.5" height="20.5" rx="5.5" />
    <path d="M174 16v8M170 20h8" />
  {/if}
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  polyline {
    stroke: color-mix(in srgb, var(--faint) 55%, transparent);
    stroke-width: 1.5;
  }
  rect {
    fill: var(--lit-face);
  }
  .next {
    fill: none;
  }
  .next,
  path {
    stroke: var(--accent-line);
    stroke-width: 1.75;
    stroke-linecap: round;
  }
  text {
    fill: var(--on-key);
    font: 700 12px/1 var(--font-mono);
  }
  @media (forced-colors: active) {
    polyline {
      stroke: GrayText;
    }
    rect:not(.next) {
      fill: CanvasText;
    }
    text {
      fill: Canvas;
    }
  }
</style>
