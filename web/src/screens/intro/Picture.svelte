<script module lang="ts">
  export type Scene = "fingers" | "letters" | "words" | "label" | "memory" | "check" | "levels" | "mistake" | "picked";
</script>

<script lang="ts">
  // One picture of an intro (screens/Intro.svelte), drawn as it ends. It plays once, and the three of an intro play in turn:
  // every time below counts from the moment the intro opens. What is not typed yet is dim, as in a text.
  import { untrack } from "svelte";
  import { fingerColor } from "../../core/keys";
  import { reduced } from "../../core/motion";
  import { app } from "../../core/state.svelte";
  import { T } from "../../core/texts";
  import Hands from "../basics/Hands.svelte";

  let { of }: { of: Scene } = $props();

  const CHAR = 16.8; // the width of a letter in a word
  const SMALL = 15; // and in the smaller words of a pair
  const MIDDLE = 115;
  const center = (chars: number, char = CHAR) => MIDDLE - (chars * char) / 2;
  const at = (ms: number) => `${ms}ms`;

  const FINGERS = "fjdk"; // the first keys of Basics: the last one is still to come
  const FINGER_MS = [120, 650, 1180];
  let finger = $state(untrack(() => of === "fingers" && !reduced()) ? -1 : FINGER_MS.length - 1);
  $effect(() => {
    if (of !== "fingers" || reduced()) return;
    const timers = FINGER_MS.map((ms, i) => setTimeout(() => (finger = i), ms));
    return () => timers.forEach(clearTimeout);
  });

  const LETTERS = "sal"; // the first of Learn, one at a time
  const LETTERS_MS = 1510;
  const LETTER_MS = 680;
  const LEARNT = "sale last";

  // the words of a check, with as many mistakes as it allows
  const words = $derived(app.learn?.words ?? 0);
  const need = $derived(app.learn?.need ?? 0);
  const missed = $derived(Array.from({ length: words - need }, (_, i) => Math.floor(((i + 0.7) * words) / (words - need))));
  const rule = $derived(words ? T.intro.learn.rule(need, words) : "");

  // how many words the levels have: the second one is shown on the way from the first to the last
  const sizes = $derived(app.practice?.wordLevels ?? []);
  const levelMs = (i: number) => [80, 730][i] ?? 1350 + (i - 2) * 100;
  const LAST_MS = 2000;

  const LINE = { x: center(10.5), first: 46, second: 117, last: 6.5 * CHAR }; // two lines of a text, and where their last words begin
  const PAIRS = [
    { word: "the", x: center(8.8, SMALL), y: 83, th: 0, ms: 4980 },
    { word: "both", x: center(8.8, SMALL) + 4.8 * SMALL, y: 83, th: 2, ms: 5260 },
    { word: "other", x: center(5, SMALL), y: 123, th: 1, ms: 5540 },
  ];
</script>

{#snippet key(ch: string, x: number, y: number, size: number, { lit = -1, gone = false, past = false, presses = [] }: { /** when it lights up, -1 for never */ lit?: number; /** its letter goes as it does */ gone?: boolean; past?: boolean; /** when it is pressed: twice */ presses?: number[] } = {})}
  <g class={["hue", { pressed: presses.length }]} style:--c={fingerColor(ch)} style:--at={at(lit)} style:--first={at(presses[0] ?? 0)} style:--second={at(presses[1] ?? 0)}>
    <rect class="side" {x} y={y + 4} width={size} height={size} rx={size * 0.2} />
    <rect class="face" {x} {y} width={size} height={size} rx={size * 0.2} />
    <g class={["light", { off: lit < 0 }]}>
      <rect class="lit-side" {x} y={y + 4} width={size} height={size} rx={size * 0.2} />
      <rect class="lit-face" {x} {y} width={size} height={size} rx={size * 0.2} />
    </g>
    <text class={["name", { on: lit >= 0, gone }]} x={x + size / 2} y={y + size / 2 + 7.5}>{ch.toUpperCase()}</text>
    {#if past}<path class="tick" d="M{x + size - 15} {y + 8.5}l3 3 6 -6" />{/if}
  </g>
{/snippet}

{#snippet word(text: string, x: number, y: number, from: number, step = 105, aim = "")}
  {#each text as ch, i (i)}
    <text class={["typed", { aim: aim.includes(ch) }]} style:--c={fingerColor(ch)} style:--at={at(from + i * step)} x={x + (i + 0.5) * CHAR} {y}>{ch}</text>
  {/each}
{/snippet}

{#snippet arrow(x: number, y: number, width: number)}
  <path class="arrow" d="M{x} {y}h{width}m-7 -6l7 6 -7 6" />
{/snippet}

<svg viewBox="0 0 230 136" fill="none" role={of === "check" ? "img" : undefined} aria-label={of === "check" ? rule : undefined} aria-hidden={of !== "check"} data-picture>
  {#if of === "fingers"}
    <svg x="52" y="-1" width="126" height="70.56" viewBox="0 0 200 112"><Hands next={FINGERS[finger] ?? ""} /></svg>
    {#each FINGERS as ch, i (ch)}{@render key(ch, 22 + i * 48, 82, 42, { lit: i === finger ? 0 : -1, past: i < finger })}{/each}
  {:else if of === "letters"}
    {#each LETTERS as ch, i (ch)}{@render key(ch, 34 + i * 58, 15, 46, { lit: LETTERS_MS + i * LETTER_MS })}{/each}
    {#each LEARNT as ch, i (i)}
      {const nth = $derived(LETTERS.indexOf(ch))}
      <text class={["learnt", { turn: nth >= 0, last: nth === LETTERS.length - 1 }]} style:--c={fingerColor(ch)} style:--at={at(LETTERS_MS + nth * LETTER_MS)} style:--open={at(LETTERS_MS)} style:--turn={at(LETTER_MS)} x={center(LEARNT.length) + (i + 0.5) * CHAR} y="114">{ch}</text>
    {/each}
  {:else if of === "words"}
    <text class="small" x="16" y="33">{T.level.at(2)}</text>
    <rect class="track" x="90" y="24" width="124" height="6" rx="3" />
    <rect class="bar gains" x="90" y="24" width="98" height="6" rx="3" />
    {@render word("the first", center(9), 76, 3620, 97)}
    {@render word("time", center(4), 117, 3620 + 10 * 97, 97)}
  {:else if of === "label"}
    {#each "asd" as ch, i (ch)}{@render key(ch, 26 + i * 63, 12, 52, ch === "s" ? { lit: 120, presses: [540, 1140] } : {})}{/each}
    {@render word("see last", center(8), 116, 540, 100, "s")}
  {:else if of === "memory"}
    {#each "asd" as ch, i (ch)}{@render key(ch, 26 + i * 63, 12, 52, ch === "s" ? { lit: 1550, gone: true } : {})}{/each}
    {@render word("sit fast", center(8), 116, 2060, 100, "s")}
  {:else if of === "check"}
    <text class="small middle" x={MIDDLE} y="26">{rule}</text>
    {#each { length: words }, i (i)}
      {const x = $derived(MIDDLE - words * 4 + 1 + i * 8)}
      <rect class="track" {x} y="44" width="6" height="14" rx="2" />
      <rect class={["hue word", { missed: missed.includes(i) }]} style:--c={fingerColor("s")} style:--at={at(3210 + i * 44)} {x} y="44" width="6" height="14" rx="2" />
    {/each}
    {@render key("s", 41, 80, 46, { lit: 0 })}
    <g class="opens" style:--at="4420ms">{@render arrow(103, 103, 24)}</g>
    <g class="opens" style:--at="4560ms">{@render key("a", 143, 80, 46, { lit: 0 })}</g>
  {:else if of === "levels"}
    {#each sizes, i (i)}
      {const x = $derived(11 + i * (214 / sizes.length))}
      <rect class="track" {x} y="59" width={214 / sizes.length - 6} height="12" rx="3.5" />
      <rect class="bar comes" style:--at={at(levelMs(i))} {x} y="59" width={214 / sizes.length - 6} height="12" rx="3.5" />
    {/each}
    <text class="level" x="11" y="35">{T.level.at(1)}</text>
    <text class="size" x="11" y="120">{T.intro.practice.size(sizes[0] ?? 0)}</text>
    <g class="opens" style:--at={at(levelMs(1))}>{@render arrow(79, 111, 25)}</g>
    {#each [1, sizes.length - 1] as nth (nth)}
      <g class={nth === 1 ? "meanwhile" : "opens"} style:--at={at(nth === 1 ? levelMs(1) : LAST_MS)} style:--for={at(LAST_MS - levelMs(1))}>
        <text class="level far" x="219" y="35">{T.level.at(nth + 1)}</text>
        <text class="size far" x="219" y="120">{T.intro.practice.size(sizes[nth] ?? 0)}</text>
      </g>
    {/each}
  {:else if of === "mistake"}
    <rect class="patch comes" style:--at="2660ms" x={LINE.x + CHAR} y={LINE.first - 27} width={CHAR} height="36" rx="4" />
    <text class="meant" x={LINE.x + 1.5 * CHAR} y={LINE.first}>h</text>
    {#each "t en" as ch, i (i)}{#if ch !== " "}<text class="typed" style:--at={at(2520 + i * 130)} x={LINE.x + (i + 0.5) * CHAR} y={LINE.first}>{ch}</text>{/if}{/each}
    <text class="wrong comes" style:--at="2660ms" x={LINE.x + 1.5 * CHAR} y={LINE.first}>x</text>
    {@render word("and", LINE.x + LINE.last, LINE.first, 3060, 90)}
    {@render word("now", LINE.x, LINE.second, 3350, 90)}
    {@render word("…", LINE.x + 4.25 * CHAR, LINE.second, 3640)}
    <g class="returns" style:--x="{-LINE.last}px" style:--y="{LINE.first - LINE.second}px">
      {#each "then" as ch, i (i)}<text class="back" x={LINE.x + LINE.last + (i + 0.5) * CHAR} y={LINE.second}>{ch}</text>{/each}
    </g>
  {:else}
    <g class="pair">{#each "th" as ch, i (ch)}<text class="aim" style:--c={fingerColor(ch)} x={center(2) + (i + 0.5) * CHAR} y="39">{ch}</text>{/each}</g>
    {#each PAIRS as { word: text, x, y, th, ms } (text)}
      {#each text as ch, i (i)}<text class={["typed less", { aim: i === th || i === th + 1 }]} style:--c={fingerColor(ch)} style:--at={at(ms)} x={x + (i + 0.5) * SMALL} {y}>{ch}</text>{/each}
    {/each}
  {/if}
</svg>

<style>
  svg[data-picture] {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  /* coloured through color: a browser blends a fill of such colours through black */
  text {
    fill: currentColor;
    color: var(--ink);
    font: 500 28px/1 var(--font-mono);
    text-anchor: middle;
  }
  .aim,
  .last {
    color: oklch(from var(--c) var(--lit-ink));
  }
  .small {
    color: var(--sub);
    font: 500 16px/1 var(--font-ui);
    text-anchor: start;
  }
  .middle {
    text-anchor: middle;
  }
  .less {
    font-size: 25px;
  }
  .level {
    font: 500 19px/1 var(--font-ui);
    text-anchor: start;
  }
  .size {
    font-size: 27px;
    text-anchor: start;
  }
  .far {
    text-anchor: end;
  }
  /* as the keys of an exercise (basics/Key.svelte) */
  .face {
    fill: var(--key);
  }
  .side {
    fill: var(--key-side);
  }
  .lit-face {
    fill: var(--lit-face);
  }
  .lit-side {
    fill: var(--lit-side);
  }
  .light {
    transition: opacity 240ms var(--ease);
  }
  .off {
    opacity: 0;
  }
  .name {
    color: color-mix(in oklab, var(--ink) 74%, var(--key));
    font-size: 21px;
    font-weight: 600;
    transition: color 240ms var(--ease);
  }
  .on {
    color: var(--on-key);
  }
  .gone {
    opacity: 0;
  }
  .tick {
    stroke: var(--sub);
    stroke-width: 2;
  }
  .arrow {
    stroke: var(--faint);
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .track {
    fill: var(--ghost);
  }
  .bar {
    fill: var(--good-round);
  }
  .word {
    fill: var(--lit-face);
  }
  .missed {
    fill: var(--bad);
  }
  .wrong {
    color: var(--bad);
  }
  .patch {
    fill: var(--bad-soft-ink);
  }
  /* only on the way: not in the picture at rest */
  .meant,
  .meanwhile {
    opacity: 0;
  }
  /* as it comes back in the text (app.css, typed) */
  .back {
    color: color-mix(in oklab, var(--bad) 70%, var(--off));
  }

  .light:not(.off),
  .comes,
  .word {
    animation: come 340ms var(--ease) var(--at) backwards;
  }
  .on {
    animation: dark 340ms var(--ease) var(--at) backwards;
  }
  .gone {
    animation:
      dark 340ms var(--ease) var(--at) backwards,
      show 390ms linear var(--at) backwards;
  }
  .typed {
    animation: dim 180ms var(--ease) var(--at) backwards;
  }
  .typed.aim {
    animation-name: faint;
  }
  .opens {
    animation: come 320ms var(--ease) var(--at) backwards;
  }
  /* a letter has its colour while it is the one learnt: the last one keeps it */
  .learnt {
    animation: dim 180ms var(--ease) var(--open) backwards;
  }
  .turn {
    animation:
      dim 180ms var(--ease) var(--open) backwards,
      turn var(--turn) var(--at);
  }
  .last {
    animation: wait calc(2 * var(--turn)) var(--open) backwards;
  }
  .pressed {
    animation:
      press 220ms var(--first),
      press 220ms var(--second);
  }
  .gains {
    transform-box: fill-box;
    transform-origin: left;
    animation: gain 1360ms steps(3) 3620ms backwards;
  }
  .meant {
    color: var(--muted);
    animation: show 120ms linear 2660ms backwards;
  }
  .meanwhile {
    animation: meanwhile var(--for) linear var(--at);
  }
  .returns {
    animation: return 900ms var(--ease) 3100ms backwards;
  }
  /* out of the word that came back, in the picture before: first up, then to the side, clear of the words on its way */
  .pair {
    --far: -240px;
    --under: 78px;
    animation:
      aside 750ms ease-in-out 4230ms backwards,
      rise 750ms var(--ease) 4230ms backwards;
  }
  @keyframes come {
    from {
      opacity: 0;
    }
  }
  @keyframes show {
    from {
      opacity: 1;
    }
  }
  @keyframes meanwhile {
    25%,
    80% {
      opacity: 1;
    }
  }
  @keyframes dark {
    from {
      color: color-mix(in oklab, var(--ink) 74%, var(--key));
    }
  }
  @keyframes dim {
    from {
      color: var(--muted);
    }
  }
  @keyframes faint {
    from {
      opacity: 0.5;
    }
  }
  @keyframes turn {
    20%,
    80% {
      color: oklch(from var(--c) var(--lit-ink));
    }
  }
  @keyframes wait {
    from {
      color: var(--muted);
    }
    12%,
    90% {
      color: var(--ink);
    }
  }
  @keyframes press {
    40% {
      translate: 0 2.7px;
    }
  }
  @keyframes gain {
    from {
      scale: 0.94 1;
    }
  }
  @keyframes return {
    from {
      opacity: 0;
      translate: var(--x) var(--y);
    }
    20% {
      opacity: 1;
    }
  }
  @keyframes aside {
    from {
      opacity: 0;
      translate: var(--far) 0;
    }
    20% {
      opacity: 1;
    }
  }
  @keyframes rise {
    from {
      transform: translateY(var(--under));
    }
  }
  /* the pictures stand under each other (screens/Intro.svelte): there is no side to come from */
  @media (max-width: 47.94em) and (orientation: portrait) {
    .pair {
      --far: 0px;
      --under: 12px;
    }
  }
  @media (forced-colors: active) {
    text {
      color: CanvasText;
    }
    .face,
    .side {
      fill: Canvas;
      stroke: CanvasText;
    }
    .lit-face,
    .bar,
    .word {
      fill: Highlight;
    }
    .on {
      color: HighlightText;
    }
    .track {
      fill: GrayText;
    }
  }
</style>
