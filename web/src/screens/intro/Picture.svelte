<script module lang="ts">
  export type Scene = "fingers" | "letters" | "words" | "label" | "memory" | "check" | "levels" | "mistake" | "picked";
</script>

<script lang="ts">
  // One picture of an intro (screens/Intro.svelte). At rest it shows how the thing ends; `run` plays it once from the start.
  import { fingerColor, fingerOf } from "../../core/keys";
  import { app } from "../../core/state.svelte";

  let { of, run }: { of: Scene; run: boolean } = $props();

  const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
  const LETTERS = [..."saldfe"]; // the first that Learn is about
  const CHAR = 10.8; // the width of a letter of a word
  const WORDS = 25; // of a check
  const MISSED = [6, 13, 20];
  const LEVELS = 10;
  const order = $derived(Object.keys(app.layout?.fingers ?? {}));
  const at = (ms: number) => `${ms}ms`;
</script>

{#snippet word(text: string, x: number, y: number, from: number, lit = "")}
  {#each text as ch, i (i)}
    <text class={["typed", { aim: lit.includes(ch) }]} style:--c={fingerColor(ch)} style:animation-delay={at(from + i * 110)} x={x + (i + 0.5) * CHAR} {y}>{ch}</text>
  {/each}
{/snippet}

<svg viewBox="0 0 220 92" preserveAspectRatio="xMinYMid meet" class={{ run }} fill="none" aria-hidden="true">
  {#if of === "fingers"}
    {#each ROWS as row, r (r)}
      {#each row as ch, i (ch)}
        <rect class="hue lights" style:--c={fingerColor(ch)} style:animation-delay={at(200 + order.indexOf(fingerOf(ch)) * 190)} x={r * 5 + i * 21} y={13 + r * 21} width="18" height="18" rx="4.5" />
      {/each}
    {/each}
  {:else if of === "letters"}
    {#each LETTERS as ch, i (ch)}
      <g class="opens" style:animation-delay={at(200 + i * 270)}>
        <rect class="hue" style:--c={fingerColor(ch)} x={i * 30} y="33" width="26" height="26" rx="7" />
        <text class="on" x={13 + i * 30} y="51">{ch.toUpperCase()}</text>
      </g>
    {/each}
    <rect class="next" x="181" y="34" width="24" height="24" rx="6" />
    <path class="next" d="M193 41v10M188 46h10" />
  {:else if of === "words"}
    {@render word("people would", 0, 40, 200)}
    <rect class="track" x="0" y="60" width="130" height="6" rx="3" />
    <rect class="bar fills" x="0" y="60" width="130" height="6" rx="3" />
  {:else if of === "label" || of === "memory"}
    <g class="press">
      <rect class="hue" style:--c={fingerColor("s")} x="0" y="4" width="44" height="44" rx="11" />
      <text class={["on big", { gone: of === "memory" }]} x="22" y="33.5">S</text>
    </g>
    {@render word(of === "label" ? "said sale" : "seed last", 0, 78, 700, "s")}
  {:else if of === "check"}
    {#each { length: WORDS }, i (i)}
      <rect class={["hue tick", { missed: MISSED.includes(i) }]} style:--c={fingerColor("s")} style:animation-delay={at(150 + i * 50)} x={i * 8} y="16" width="6" height="14" rx="2" />
    {/each}
    <rect class="hue" style:--c={fingerColor("s")} x="0" y="48" width="28" height="28" rx="7.5" />
    <text class="on" x="14" y="67">S</text>
    <rect class="next" x="35" y="49" width="26" height="26" rx="6.5" />
    <g class="opens" style:animation-delay="1550ms">
      <rect class="hue" style:--c={fingerColor("a")} x="34" y="48" width="28" height="28" rx="7.5" />
      <text class="on" x="48" y="67">A</text>
    </g>
  {:else if of === "levels"}
    {#each { length: LEVELS }, i (i)}
      <rect class="bar grows" style:animation-delay={at(150 + i * 130)} style:opacity={0.45 + i * 0.055} x={i * 19} y={70 - i * 6} width="14" height={12 + i * 6} rx="3.5" />
    {/each}
  {:else if of === "mistake"}
    <rect class="patch" x={CHAR} y="35" width={CHAR} height="23" rx="3" />
    {@render word("people", 0, 52, 150)}
    {@render word("say", 7 * CHAR, 52, 950)}
    <g class="flies"><g class="lifts">
      {#each "people" as ch, i (i)}<text class="back" x={(11.5 + i) * CHAR} y="52">{ch}</text>{/each}
    </g></g>
  {:else}
    {@render word("then", 0, 34, 150, "th")}
    <g class="drops">
      {#each "th" as ch, i (ch)}<text class="aim" style:--c={fingerColor(ch)} x={(1.5 + i) * CHAR} y="74">{ch}</text>{/each}
    </g>
    <g class="around">
      {#each [[0, "o"], [3, "e"], [4, "r"]] as const as [i, ch] (i)}<text x={(i + 0.5) * CHAR} y="74">{ch}</text>{/each}
    </g>
  {/if}
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  text {
    fill: var(--ink);
    font: 500 18px/1 var(--font-mono);
    text-anchor: middle;
  }
  .aim {
    fill: oklch(from var(--c) var(--lit-ink));
  }
  .back {
    fill: var(--good-round);
  }
  rect {
    fill: var(--lit-face);
  }
  .on {
    fill: var(--on-key);
    font-weight: 700;
  }
  .big {
    font-size: 22px;
  }
  .gone {
    opacity: 0;
  }
  .next {
    fill: none;
    stroke: var(--faint);
    stroke-width: 1.75;
    stroke-linecap: round;
  }
  .track {
    fill: var(--ghost);
  }
  .bar {
    fill: var(--good-round);
  }
  .missed {
    fill: var(--bad);
  }
  .patch {
    fill: color-mix(in oklab, var(--bad) 34%, transparent);
  }
  .run :is(.lights, .tick) {
    animation: light 300ms var(--ease) backwards;
  }
  .run .typed {
    animation: type 200ms var(--ease) backwards;
  }
  .run :is(.opens, .around, .patch) {
    animation: come 320ms var(--ease) backwards;
  }
  .run .patch {
    animation-delay: 300ms;
  }
  .run .around {
    animation-delay: 1500ms;
  }
  .fills {
    transform-box: fill-box;
    transform-origin: left;
  }
  .run .fills {
    animation: fill 1500ms linear 200ms backwards;
  }
  .grows {
    transform-box: fill-box;
    transform-origin: bottom;
  }
  .run .grows {
    animation: grow 380ms var(--ease) backwards;
  }
  .run .press {
    animation: press 340ms var(--ease) 620ms;
  }
  .run .gone {
    animation: go 500ms linear 150ms backwards;
  }
  .run .flies {
    animation: fly 700ms var(--ease) 1400ms backwards;
  }
  .run .lifts {
    animation: lift 700ms var(--ease) 1400ms;
  }
  .run .drops {
    animation: drop 620ms var(--ease) 850ms backwards;
  }
  @keyframes light {
    from {
      opacity: 0.22;
    }
  }
  @keyframes type {
    from {
      opacity: 0.35;
    }
  }
  @keyframes come {
    from {
      opacity: 0;
    }
  }
  @keyframes fill {
    from {
      scale: 0 1;
    }
  }
  @keyframes grow {
    from {
      scale: 1 0;
    }
  }
  @keyframes press {
    40% {
      translate: 0 3px;
    }
  }
  @keyframes go {
    from {
      opacity: 1;
    }
  }
  @keyframes fly {
    from {
      opacity: 0;
      translate: -118.8px 0;
    }
    15% {
      opacity: 1;
    }
  }
  @keyframes lift {
    40% {
      translate: 0 -24px;
    }
  }
  @keyframes drop {
    from {
      opacity: 0;
      translate: -10.8px -40px;
    }
    20% {
      opacity: 1;
    }
  }
  @media (forced-colors: active) {
    rect:not(.next, .track) {
      fill: CanvasText;
    }
    .track {
      fill: GrayText;
    }
    text {
      fill: CanvasText;
    }
    .on {
      fill: Canvas;
    }
  }
</style>
