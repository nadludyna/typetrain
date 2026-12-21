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
    /** work: the one the rounds lean on, on a plate in the accent */
    work?: boolean;
    /** ahead: the one that opens next, ringed once in the accent; it is bare until then */
    ahead?: boolean;
    /** closed: neither open nor next: bare, though it may still be picked (a word level far off) */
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
  // The one thing the page is made of: a key. Its cap stands on its side and goes down under a press; what is
  // learned pours into it from below in its finger's colour, and the legend turns over where the colour reaches it.
  // The same key draws the board's letters, the word levels, Basics' steps and the space bar that fills as the round
  // goes. Only transforms and opacity move.
  import type { Snippet } from "svelte";
  import { tip as hint } from "./tip";

  let {
    label,
    state: s,
    color = "var(--key-plain)",
    tone = "var(--ink)",
    now = false,
    from = false,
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
    /** tone: the colour of its legend where nothing is poured: the finger's shade for the page */
    tone?: string;
    /** now: the key to press: a fingertip rests on it */
    now?: boolean;
    from?: boolean;
    bump?: boolean;
    pulse?: boolean;
    /** across: fills from the left (the space bar) */
    across?: boolean;
    /** small: a key in a row of its own (levels, steps), its legend in the middle */
    small?: boolean;
    key?: string;
    children?: Snippet;
  } = $props();

  const open = $derived(!!s && !s.ahead && !s.closed);
  // an empty key's colour waits a little past its edge: at a scale of a fraction of a pixel it would show as a line
  const left = $derived(open && s?.fill ? `${Math.round((1 - s.fill) * 1000) / 10}%` : "104%");
  const out = $derived(across ? `-${left} 0` : `0 ${left}`);
  const back = $derived(across ? `${left} 0` : `0 -${left}`);
</script>

{#snippet words()}
  <span class="legend">{label}</span>
  {#if s?.gain}<span class="gain">{s.gain}</span>{/if}
  {#if s?.num}<span class="num" class:show={s.show}>{s.num}</span>{/if}
{/snippet}

<svelte:element
  this={s?.pick ? "button" : "div"}
  type={s?.pick ? "button" : undefined}
  role={s?.pick || !key ? undefined : "img"}
  class="cap"
  class:open
  class:work={s?.work}
  class:ahead={s?.ahead}
  class:now
  class:from
  class:across
  class:small
  data-key={key}
  data-lit={(open && key !== " ") || undefined}
  data-fill={open ? (s?.fill ?? 0).toFixed(2) : undefined}
  aria-label={s?.name ?? (key ? label || key : undefined)}
  aria-pressed={s?.pick ? !!s.picked : undefined}
  aria-current={s?.work && !key ? "step" : undefined}
  style:--c={color}
  style:--t={tone}
  style:--order={s?.order ?? 0}
  onclick={s?.pick}
  use:hint={s?.tip}
>
  <span class="face">
    {@render words()}
    <span class="pour" style:translate={out} aria-hidden="true"><span class="turned" style:translate={back}>{@render words()}</span></span>
    {#if bump}<i class="bump" class:pulse aria-hidden="true"></i>{/if}
    <i class="fingertip" aria-hidden="true"></i>
    {@render children?.()}
  </span>
  {#if s?.slips}<span class="slips">{s.slips}</span>{/if}
</svelte:element>

<style>
  .cap {
    --lip: 6px;
    --round: 13px;
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    border-radius: var(--round);
    background: var(--key-side);
    color: var(--key-off);
    font-family: var(--font-ui);
    text-align: left;
    /* the press is the cap's own, not the whole key's */
    scale: none !important;
  }
  .open {
    background: var(--open-side);
    color: var(--t);
  }
  .face {
    position: absolute;
    inset: 0 0 var(--lip) 0;
    border-radius: inherit;
    background: var(--key);
    overflow: hidden;
    transition: translate 120ms var(--ease);
  }
  .open > .face {
    background: var(--open-face);
  }
  button.cap {
    cursor: pointer;
  }
  button.cap:hover > .face {
    translate: 0 -2px;
  }
  button.cap:active > .face {
    translate: 0 4px;
  }
  /* what is learned: the colour, and in it the legend once more, turned over; the two move against each other, so the
     legend stands still while the colour rises behind it */
  .pour,
  .turned {
    position: absolute;
    inset: 0;
    transition: translate 720ms var(--ease) calc(var(--order) * 28ms);
  }
  .work :is(.pour, .turned),
  .across :is(.pour, .turned) {
    transition-delay: 0ms;
    transition-duration: 260ms;
  }
  .pour {
    overflow: hidden;
    background: var(--poured);
    color: var(--on-key);
  }
  .legend {
    position: absolute;
    top: 9px;
    left: 13px;
    font-size: 21px;
    font-weight: 600;
    line-height: 1;
    text-transform: uppercase;
  }
  .num,
  .gain {
    position: absolute;
    font: 600 13px/1 var(--font-mono);
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
  }
  .num {
    top: 11px;
    right: 9px;
    opacity: 0;
    transition: opacity 160ms var(--ease);
  }
  .num.show {
    opacity: 1;
  }
  .gain {
    right: 9px;
    bottom: 9px;
    font-size: 17px;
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
    bottom: 7px;
    left: calc(50% - 8px);
    width: 16px;
    height: 3px;
    border-radius: 2px;
    background: currentColor;
    opacity: 0.55;
  }
  .open .bump {
    background: var(--ink);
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
  /* the plate a key stands on: the accent whole under the one in work, a thin line of it round the one that opens next */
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
  .ahead::before {
    z-index: 1;
    inset: 0;
    border-width: 2px;
    border-radius: inherit;
    opacity: 1;
  }
  .ahead {
    color: var(--mark-text);
  }
  /* where the finger goes: its tip on the key, opacity alone */
  .fingertip {
    position: absolute;
    bottom: 10px;
    left: calc(50% - 10px);
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--tip);
    box-shadow: 0 0 0 4px var(--tip-edge);
    opacity: 0;
    transition: opacity 90ms var(--ease);
  }
  .now .fingertip {
    opacity: 1;
  }
  /* what the round gave stands in the right corner: the fingertip moves aside for it, the bump steps back */
  .face:has(> .gain) .fingertip {
    left: 12px;
  }
  .face:has(> .gain) .bump {
    opacity: 0;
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
  /* the space bar: its words in the middle of its height, in the text's own font */
  .across .legend {
    top: calc(50% - 8px);
    left: 18px;
    font: 500 16px/1 var(--font-mono);
    text-transform: none;
    font-variant-numeric: tabular-nums;
  }
  /* a key in a row of its own */
  .small {
    --lip: 4px;
    --round: 9px;
  }
  .small .legend {
    top: calc(50% - 7px);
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
  .small.ahead::before {
    border-width: 1.5px;
  }
  button.small:active > .face {
    translate: 0 3px;
  }
</style>
