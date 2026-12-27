<script lang="ts">
  // A word as a train: a car for every letter and the engine in front, which is the space. Typed through, it leaves on the
  // right, and the next one comes in right behind it. The picture is done by the compositor alone.
  import type { TransitionConfig } from "svelte/transition";
  import { cubicOut } from "svelte/easing";
  import { fingerColor, fingerOf } from "../../core/keys";
  import { ms } from "../../core/motion";
  import { app } from "../../core/state.svelte";

  let { line, at, wrong, leaves }: {
    /** the word, and the space after it */
    line: string;
    at: number;
    wrong: string;
    /** the last train: it goes with no other one behind it */
    leaves: boolean;
  } = $props();

  const word = $derived([...line.trim()]);
  const paint = (ch: string) => app.layout?.fingers[fingerOf(ch)]?.color;

  // both run the whole length of the rail at one speed, so the next train follows the last one and never runs into it
  const comes = (_: Element): TransitionConfig => ({ duration: ms(520), easing: cubicOut, css: (t) => `translate: ${(t - 1) * 100}cqw 0` });
  const goes = (_: Element): TransitionConfig => ({ duration: ms(520), easing: cubicOut, css: (t) => `translate: ${(1 - t) * 100}cqw 0` });
</script>

<div class="line" aria-hidden="true">
  <span class="track"></span>
  <div class="train" class:leaves in:comes out:goes style:--n={word.length}>
    {#each word as ch, i (i)}
      <span class="car" class:past={i < at} class:now={i === at} class:bad={wrong && i === at} style:--c={paint(ch)} style:--text={fingerColor(ch)}
        ><span class="face">{ch.toUpperCase()}</span>{#if wrong && i === at}<b class="wrong">{wrong.trim() ? wrong.toUpperCase() : "␣"}</b>{/if}</span
      >
    {/each}
    <span class="car engine" class:now={at === word.length} class:bad={wrong && at === word.length}
      ><span class="face"><svg viewBox="0 0 24 10"><path d="M2 2v5h20V2" /></svg><i></i></span>{#if wrong && at === word.length}<b class="wrong">{wrong.toUpperCase()}</b>{/if}</span
    >
  </div>
</div>

<style>
  .line {
    --w: min(66px, 7.4cqw);
    --h: 62px;
    position: absolute;
    inset: 0;
    display: grid;
    align-content: center;
    justify-items: center;
    container-type: inline-size;
    /* a train is seen on its rail only: it comes from one end of it and is gone at the other */
    mask: linear-gradient(90deg, transparent, #000 20px calc(100% - 20px), transparent);
  }
  @media (max-height: 39.99em) {
    .line {
      --h: 54px;
    }
  }
  .train {
    display: flex;
    grid-area: 1 / 1;
    gap: 6px;
    padding-bottom: 16px;
  }
  .train.leaves {
    animation: leave 520ms cubic-bezier(0.5, 0, 0.9, 0.5) forwards;
  }
  @keyframes leave {
    to {
      translate: 100cqw 0;
    }
  }
  /* the rail and its sleepers, from one edge of the board to the other */
  .track {
    width: 100%;
    height: 9px;
    grid-area: 1 / 1;
    align-self: end;
    border-top: 3px solid var(--sleeper);
    background: repeating-linear-gradient(90deg, var(--sleeper) 0 3px, transparent 0 12px);
  }
  .car {
    position: relative;
    width: var(--w);
    height: var(--h);
  }
  .face {
    position: absolute;
    inset: 0 0 6px;
    display: grid;
    place-items: center;
    border-radius: 11px;
    background: var(--small-key);
    box-shadow: 0 5px 0 oklch(from var(--c) 0.6 calc(c * 0.8) h);
    color: var(--ink);
    font: 600 24px var(--font-mono);
  }
  /* the wheels, on the rail */
  .car::before {
    position: absolute;
    right: 9px;
    bottom: -9px;
    left: 9px;
    height: 12px;
    background:
      radial-gradient(circle at 6px 6px, var(--muted) 5.5px, transparent 6px) left / 12px 12px no-repeat,
      radial-gradient(circle at 6px 6px, var(--muted) 5.5px, transparent 6px) right / 12px 12px no-repeat;
    content: "";
  }
  /* the coupling to the car in front */
  .car:not(.engine)::after {
    position: absolute;
    right: -8px;
    bottom: 12px;
    width: 10px;
    height: 4px;
    background: var(--muted);
    content: "";
  }
  /* a car is loaded with its colour as its letter is typed; the one to load has the ring and a little of it */
  .car.past .face {
    background: var(--c);
    box-shadow: 0 5px 0 oklch(from var(--c) 0.5 calc(c * 0.8) h);
    color: var(--on-key);
  }
  .car.now .face {
    background: color-mix(in oklab, var(--c) 28%, var(--small-key));
  }
  .engine.now .face {
    background: var(--c);
    color: var(--on-key);
  }
  .car.past .face {
    animation: load 200ms var(--ease);
  }
  @keyframes load {
    35% {
      translate: 0 4px;
    }
  }
  .car.now .face::after {
    position: absolute;
    inset: -4px -4px -9px;
    border: 2px solid var(--accent-line);
    border-radius: 15px;
    content: "";
  }
  .car.bad .face::after {
    border-color: var(--bad);
  }
  .engine {
    --c: var(--yellow);
    width: calc(var(--w) * 1.45);
  }
  .engine .face,
  .engine.now .face::after {
    border-start-end-radius: 34px;
    border-end-end-radius: 16px;
  }
  .engine .face {
    padding-right: 30%;
  }
  .engine svg {
    width: 26px;
    height: 11px;
  }
  .engine path {
    fill: none;
    stroke: currentColor;
    stroke-width: 2.4;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  /* its windscreen */
  .engine i {
    position: absolute;
    top: 11px;
    right: 11px;
    width: 20px;
    height: 17px;
    border-radius: 4px 13px 4px 4px;
    background: var(--on-key);
    opacity: 0.8;
  }
  .wrong {
    position: absolute;
    z-index: 2;
    top: -14px;
    right: -14px;
    display: grid;
    min-width: 26px;
    height: 26px;
    place-items: center;
    border-radius: 8px;
    background: var(--bad);
    color: var(--paper);
    font: 600 15px var(--font-mono);
  }
  @media (forced-colors: active) {
    .face {
      border: 1px solid GrayText;
    }
    .car.past .face {
      border-color: CanvasText;
    }
    .car.now .face {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
    }
  }
</style>
