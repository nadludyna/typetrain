<script module lang="ts">
  /** What a key says about itself: how full it is, and which of the page's few marks it wears. */
  export interface CapState {
    /** fill: 0 to 1, how far the key is toward its mark: full, it is there */
    fill: number;
    /** num: its number, small in the corner, there when the board is pointed at (always, with show) */
    num?: string;
    show?: boolean;
    /** gain: what the last round changed, in the other corner */
    gain?: string;
    /** filled: it got to its mark just now: it lights whole once */
    filled?: boolean;
    /** work: the one the rounds lean on, ringed in the accent */
    work?: boolean;
    /** ahead: the one that opens next: bare until then, its edge dashed */
    ahead?: boolean;
    /** closed: neither open nor next: bare, though it may still be picked (a step far off) */
    closed?: boolean;
    /** pick: a key that can be chosen, and whether it is */
    pick?: () => void;
    picked?: boolean;
    tip?: string;
    /** name: what a screen reader says for it */
    name?: string;
    /** slips: how many times it was hit instead of the letter in work */
    slips?: number;
    /** order: its turn when several keys fill at once */
    order?: number;
  }
</script>

<script lang="ts">
  // The one thing the page is made of: a key. Its cap stands on its side and goes down under a press; what is learned
  // pours into it from below in its finger's colour, with the light on its surface, over the legend at the cap's foot.
  // The key to press lights whole. The same key draws the board's letters, Basics' steps, the first visit's answers and
  // the space bar. Only transforms and opacity move; a key's light turns on and off at once, as a light does.
  import type { Snippet } from "svelte";
  import { tip as hint } from "./tip";

  let {
    label,
    state: s,
    color = "var(--key-plain)",
    now = false,
    bump = false,
    pulse = false,
    across = false,
    small = false,
    key,
    children,
  }: {
    label: string;
    /** state: none, a key not open yet: bare */
    state?: CapState;
    color?: string;
    /** now: the key to press: lit, and a little down, as under a finger */
    now?: boolean;
    bump?: boolean;
    pulse?: boolean;
    /** across: the space bar: a line along its foot fills from the left */
    across?: boolean;
    /** small: a key in a row of its own (the steps), its legend in the middle */
    small?: boolean;
    key?: string;
    children?: Snippet;
  } = $props();

  const open = $derived(!!s && !s.ahead && !s.closed);
  // an empty key's colour waits a little past its edge: at a scale of a fraction of a pixel it would show as a line
  const left = $derived(open && s?.fill ? `${Math.round((1 - s.fill) * 1000) / 10}%` : "106%");
</script>

<svelte:element
  this={s?.pick ? "button" : "div"}
  type={s?.pick ? "button" : undefined}
  role={s?.pick || !key ? undefined : "img"}
  class="cap"
  class:open={open && !across}
  class:poured={open && !across && (s?.fill ?? 0) > 0.5}
  class:work={s?.work}
  class:ahead={s?.ahead}
  class:filled={s?.filled}
  class:now
  class:across
  class:small
  data-key={key}
  data-lit={(open && key !== " ") || undefined}
  data-fill={open ? (s?.fill ?? 0).toFixed(2) : undefined}
  aria-label={s?.name ?? (key ? label || key : undefined)}
  aria-pressed={s?.pick ? !!s.picked : undefined}
  aria-current={s?.work && !key ? "step" : undefined}
  style:--c={color}
  style:--order={s?.order ?? 0}
  onclick={s?.pick}
  use:hint={s?.tip}
>
  <span class="face">
    {#if across}<span class="way" class:none={!label} aria-hidden="true"><i style:translate="-{left} 0"></i></span>
    {:else}<span class="vessel" aria-hidden="true"><i class="pour" class:full={s?.fill === 1} style:translate="0 {left}"></i></span>{/if}
    {#if label}<span class="legend">{label}</span>{/if}
    {#if s?.gain}<span class="gain">{s.gain}</span>{/if}
    {#if s?.num}<span class="num" class:show={s.show}>{s.num}</span>{/if}
    {#if bump}<i class="bump" class:pulse aria-hidden="true"></i>{/if}
    {@render children?.()}
  </span>
  {#if s?.slips}<span class="slips">{s.slips}</span>{/if}
</svelte:element>

<style>
  .cap {
    --lip: 6px;
    --round: 12px;
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    border-radius: var(--round);
    /* its side is under it, not behind it: a cap that goes down shows the tray over it */
    background: linear-gradient(transparent 50%, var(--side) 50%);
    --side: var(--key-side);
    color: var(--key-off);
    font-family: var(--font-ui);
    text-align: left;
    /* the press is the cap's own, not the whole key's; and its light turns on at once: a button's colour eased in
       would restyle all that stands on the cap on every frame of a key press */
    scale: none !important;
    transition: none;
  }
  .open {
    --side: var(--open-side);
    color: var(--key-on);
  }
  /* the colour stands over the legend: dark on it, as on a printed keycap */
  .poured {
    color: var(--on-key);
  }
  .face {
    position: absolute;
    inset: 0 0 var(--lip) 0;
    /* by its value, here and below: a child that says "inherit" is restyled on every frame its parent moves */
    border-radius: var(--round);
    background: var(--key);
  }
  /* the light on the cap's upper edge; over it, a key's light when it fills: the finger's colour whole, once */
  .face::after,
  .face::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: var(--round);
    pointer-events: none;
  }
  .face::after {
    box-shadow: inset 0 1px 0 var(--key-edge);
  }
  .face::before {
    z-index: 1;
    background: var(--lit);
    opacity: 0;
  }
  .filled > .face::before {
    animation: flash 1100ms var(--ease) calc(420ms + var(--order) * 28ms) backwards;
  }
  @keyframes flash {
    0% {
      opacity: 0;
    }
    18% {
      opacity: 1;
    }
  }
  .open > .face {
    background: var(--open-face);
  }
  .open > .face::after {
    box-shadow: inset 0 1px 0 var(--open-edge);
  }
  /* only under the pointer: while a round is typed a key's travel is its press alone (typing/Keyboard.svelte) */
  button.cap {
    cursor: pointer;
  }
  button.cap:hover > .face {
    transition: translate 120ms var(--ease);
  }
  button.cap:hover > .face {
    translate: 0 -2px;
  }
  button.cap:active > .face {
    translate: 0 4px;
  }
  /* it cuts the fill to the cap's shape, and only the fill: the words stand beside it, never cut */
  .vessel {
    position: absolute;
    inset: 0;
    border-radius: var(--round);
    overflow: hidden;
  }
  /* what is learned: the colour, risen as far as it goes, and the light on its surface */
  .pour {
    position: absolute;
    inset: 0;
    background: var(--poured);
    box-shadow: inset 0 2px 0 var(--surface-line);
    transition: translate 720ms var(--ease) calc(var(--order) * 28ms);
  }
  .work .pour {
    transition-delay: 0ms;
    transition-duration: 260ms;
  }
  /* to the brim: the surface is the cap's own upper edge */
  .pour.full {
    box-shadow: none;
  }
  .legend {
    position: absolute;
    z-index: 2;
    bottom: 14px;
    left: 11px;
    font-size: 22px;
    font-weight: 600;
    line-height: 1;
    text-transform: uppercase;
  }
  .num,
  .gain {
    position: absolute;
    z-index: 2;
    font: 600 13px/1 var(--font-mono);
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
  }
  .num {
    right: 9px;
    bottom: 17px;
    opacity: 0;
    transition: opacity 160ms var(--ease);
  }
  .num.show {
    opacity: 1;
  }
  .gain {
    top: 7px;
    right: 7px;
    padding: 3px 5px;
    border-radius: 6px;
    background: var(--on-key);
    color: var(--gain);
    font-size: 14px;
    animation: gain 420ms var(--ease) calc(240ms + var(--order) * 28ms) backwards;
  }
  @keyframes gain {
    from {
      opacity: 0;
      translate: 0 14px;
    }
  }
  .bump {
    position: absolute;
    z-index: 2;
    bottom: 5px;
    left: calc(50% - 9px);
    width: 18px;
    height: 3px;
    border-radius: 2px;
    background: currentColor;
    opacity: 0.55;
  }
  .pulse {
    animation: bump 1100ms var(--ease) infinite alternate;
  }
  @keyframes bump {
    from {
      opacity: 0.2;
    }
    to {
      opacity: 1;
    }
  }
  /* the key to press: the one lit key of the board, down under its finger; how full it is still shows in it */
  .now {
    --side: var(--lit-side);
    color: var(--on-key);
  }
  .now > .face {
    background: var(--lit-face);
    translate: 0 2px;
  }
  .now .pour {
    background: var(--lit);
    transition: none;
  }
  .now:not(.open) > .face {
    background: var(--lit);
  }
  /* the ring round the one in work: the board's one mark in the accent */
  .cap::before {
    content: "";
    position: absolute;
    inset: -4px;
    border-radius: calc(var(--round) + 4px);
    border: 3px solid var(--mark);
    opacity: 0;
    pointer-events: none;
    transition: opacity 200ms var(--ease);
  }
  .work::before {
    opacity: 1;
  }
  /* the one that opens next: a place marked out, not a key yet */
  .ahead {
    --side: transparent;
    color: var(--sub);
  }
  .ahead > .face {
    background: none;
  }
  .ahead > .face::after {
    box-shadow: none;
    border: 2px dashed var(--faint);
    opacity: 0.75;
  }
  .slips {
    position: absolute;
    top: -9px;
    right: -9px;
    display: grid;
    place-items: center;
    min-width: 26px;
    height: 26px;
    padding: 0 7px;
    border-radius: 13px;
    background: var(--bad);
    color: #141414;
    font: 600 14px/1 var(--font-mono);
  }
  /* the space bar: its words in the middle, clear of the line along its foot */
  .across {
    color: var(--ink);
  }
  .across .legend {
    top: 13px;
    bottom: auto;
    left: 0;
    width: 100%;
    text-align: center;
    font: 500 16px/1 var(--font-mono);
    text-transform: none;
    font-variant-numeric: tabular-nums;
  }
  .way {
    position: absolute;
    right: 14px;
    bottom: 8px;
    left: 14px;
    height: 4px;
    border-radius: 2px;
    background: var(--ghost);
    overflow: hidden;
  }
  .way.none {
    opacity: 0;
  }
  .way i {
    position: absolute;
    inset: 0;
    border-radius: 2px;
    background: var(--mark);
    transition: translate 260ms var(--ease);
  }
  .across.now {
    color: var(--on-key);
  }
  .across.now .way {
    background: rgb(0 0 0 / 0.2);
  }
  .across.now .way i {
    background: var(--on-key);
  }
  /* a key in a row of its own */
  .small {
    --lip: 4px;
    --round: 9px;
  }
  .small .legend {
    top: calc(50% - 7px);
    bottom: auto;
    left: 0;
    width: 100%;
    text-align: center;
    font: 600 14px/1 var(--font-mono);
    text-transform: none;
  }
  .small.work::before {
    inset: -3px;
    border-width: 2px;
    border-radius: 12px;
  }
  .small.ahead > .face::after {
    border-width: 1.5px;
  }
  button.small:active > .face {
    translate: 0 3px;
  }
</style>
