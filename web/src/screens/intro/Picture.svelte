<script module lang="ts">
  export type Scene = "fingers" | "letters" | "words" | "label" | "memory" | "check" | "levels" | "mistake" | "picked";

  /** BEGINS is when each picture starts to play, in milliseconds from the moment its intro opens: when the one before has ended. */
  export const BEGINS: Record<Scene, number> = {
    fingers: 120,
    letters: 1510,
    words: 3620,
    label: 120,
    memory: 1550,
    check: 3210,
    levels: 120,
    mistake: 2520,
    picked: 4400,
  };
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
  const LETTER_MS = 680;
  const LEARNT = "sale last";

  // the words of a check, with as many mistakes as it allows
  const words = $derived(app.learn?.words ?? 0);
  const need = $derived(app.learn?.need ?? 0);
  const missed = $derived(Array.from({ length: words - need }, (_, i) => Math.floor(((i + 0.7) * words) / (words - need))));
  const rule = $derived(words ? T.intro.learn.rule(need, words) : "");

  const sizes = $derived(app.practice?.wordLevels ?? []); // how many words each level has
  const level = $derived(206 / sizes.length); // the way from one level to the next

  const LINE = { x: center(11.5), first: 46, second: 117, last: 6.5 * CHAR }; // two lines of a text, and where their last words begin
  const SOURCE = { x: center(4, SMALL), y: 34 }; // the word a pair was hard in
  const PAIRS = [
    { word: "the", x: center(8.8, SMALL), y: 91, th: 0, ms: 4800 },
    { word: "both", x: center(8.8, SMALL) + 4.8 * SMALL, y: 91, th: 2, ms: 5050 },
    { word: "other", x: center(5, SMALL), y: 128, th: 1, ms: 5300 },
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
    {#each LETTERS as ch, i (ch)}{@render key(ch, 34 + i * 58, 15, 46, { lit: BEGINS.letters + i * LETTER_MS })}{/each}
    {#each LEARNT as ch, i (i)}
      {const nth = $derived(LETTERS.indexOf(ch))}
      <text class={["learnt", { turn: nth >= 0, last: nth === LETTERS.length - 1 }]} style:--c={fingerColor(ch)} style:--at={at(BEGINS.letters + nth * LETTER_MS)} style:--open={at(BEGINS.letters)} style:--turn={at(LETTER_MS)} x={center(LEARNT.length) + (i + 0.5) * CHAR} y="114">{ch}</text>
    {/each}
  {:else if of === "words"}
    <text class="small" x="16" y="33">{T.level.at(2)}</text>
    <rect class="track" x="90" y="24" width="124" height="6" rx="3" />
    <rect class="bar gains" x="90" y="24" width="98" height="6" rx="3" />
    {@render word("the first", center(9), 76, BEGINS.words, 97)}
    {@render word("time", center(4), 117, BEGINS.words + 10 * 97, 97)}
  {:else if of === "label"}
    {#each "asd" as ch, i (ch)}{@render key(ch, 26 + i * 63, 12, 52, ch === "s" ? { lit: 120, presses: [540, 1140] } : {})}{/each}
    {@render word("see last", center(8), 116, 540, 100, "s")}
  {:else if of === "memory"}
    {#each "asd" as ch, i (ch)}{@render key(ch, 26 + i * 63, 12, 52, ch === "s" ? { lit: BEGINS.memory, gone: true } : {})}{/each}
    {@render word("sit fast", center(8), 116, 2060, 100, "s")}
  {:else if of === "check"}
    <text class="small middle" x={MIDDLE} y="26">{rule}</text>
    {#each { length: words }, i (i)}
      {const x = $derived(MIDDLE - words * 4 + 1 + i * 8)}
      <rect class="track" {x} y="44" width="6" height="14" rx="2" />
      <rect class={["hue word", { missed: missed.includes(i) }]} style:--c={fingerColor("s")} style:--at={at(BEGINS.check + i * 44)} {x} y="44" width="6" height="14" rx="2" />
    {/each}
    {@render key("s", 41, 80, 46, { lit: 0 })}
    <g class="opens" style:--at="4420ms">{@render arrow(103, 103, 24)}</g>
    <g class="opens" style:--at="4560ms">{@render key("a", 143, 80, 46, { lit: 0 })}</g>
  {:else if of === "levels"}
    {#each sizes, i (i)}
      <rect class="track" x={15 + i * level} y="23" width={level - 6} height="24" rx="4" />
      <rect class="bar comes" style:--at={at(120 + i * 194)} x={15 + i * level} y="23" width={level - 6} height="24" rx="4" />
    {/each}
    <text class="size" x="17" y="116">{T.intro.practice.size(sizes[0] ?? 0)}</text>
    <g class="reaches">{@render arrow(61, 109, 18)}</g>
    <text class="size most" x="87" y="116">{T.intro.practice.size(sizes.at(-1) ?? 0)}</text>
    <text class="unit most" x="213" y="116">{T.intro.practice.words}</text>
  {:else if of === "mistake"}
    {const wrong = $derived(LINE.x + 4 * CHAR)}
    {@render word("worl", LINE.x, LINE.first, BEGINS.mistake, 110)}
    <rect class="patch comes" style:--at="2960ms" x={wrong} y={LINE.first - 27} width={CHAR} height="36" rx="4" />
    <text class="meant" x={wrong + CHAR / 2} y={LINE.first}>d</text>
    <text class="wrong comes" style:--at="2960ms" x={wrong + CHAR / 2} y={LINE.first}>s</text>
    {@render word("and", LINE.x + LINE.last, LINE.first, 3200, 90)}
    {@render word("now", LINE.x, LINE.second, 3490, 90)}
    {@render word("…", LINE.x + 4.25 * CHAR, LINE.second, 3780)}
    <g class="returns" style:--x="{-LINE.last}px" style:--y="{LINE.first - LINE.second}px">
      {#each "world" as ch, i (i)}<text class="again" style:--at={at(4150 + i * 80)} x={LINE.x + LINE.last + (i + 0.5) * CHAR} y={LINE.second}>{ch}</text>{/each}
    </g>
  {:else}
    {#each "with" as ch, i (i)}<text class={["typed less", { aim: i > 1 }]} style:--c={fingerColor(ch)} style:--at={at(BEGINS.picked + i * 90)} x={SOURCE.x + (i + 0.5) * SMALL} y={SOURCE.y}>{ch}</text>{/each}
    <path class="arrow" d="M{MIDDLE} 48v17m-6 -7l6 7 6 -7" />
    {#each PAIRS as { word: text, x, y, th, ms } (text)}
      {#each text as ch, i (i)}<text class={["typed less", { aim: i === th || i === th + 1 }]} style:--c={fingerColor(ch)} style:--at={at(ms + 380)} x={x + (i + 0.5) * SMALL} {y}>{ch}</text>{/each}
      <g class="flies" style:--at={at(ms)} style:--x="{SOURCE.x + 2 * SMALL - x - th * SMALL}px" style:--y="{SOURCE.y - y}px">
        {#each "th" as ch, i (ch)}<text class="aim less" style:--c={fingerColor(ch)} x={x + (th + i + 0.5) * SMALL} {y}>{ch}</text>{/each}
      </g>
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
  .size {
    font-size: 20px;
    text-anchor: start;
  }
  .unit {
    color: var(--sub);
    font: 500 16px/1 var(--font-ui);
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
  .meant {
    opacity: 0;
  }
  .flies {
    opacity: 0;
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
    animation: show 120ms linear 2960ms backwards;
  }
  /* the number of words grows with the levels: its end is reached with the last one */
  .reaches {
    animation: faint 1940ms linear 120ms backwards;
  }
  .most {
    animation: dim 460ms var(--ease) 1760ms backwards;
  }
  .returns {
    animation: return 900ms var(--ease) 3200ms backwards;
  }
  /* red until it is typed once more, as in the text (app.css, .back) */
  .again {
    animation: again 180ms var(--ease) var(--at) backwards;
  }
  /* to the next words that have the pair, where it lights up as it lands */
  .flies {
    animation: fly 480ms var(--ease) var(--at);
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
  @keyframes again {
    from {
      color: color-mix(in oklab, var(--bad) 70%, var(--off));
    }
  }
  @keyframes fly {
    from {
      opacity: 1;
      translate: var(--x) var(--y);
    }
    90% {
      opacity: 1;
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
