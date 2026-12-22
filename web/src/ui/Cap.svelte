<script module lang="ts">
  import type { Tip } from "./tip";

  /** What one key shows. */
  export interface CapState {
    /** progress to the key's target, 0 to 1 */
    fill: number;
    /** the exact value; visible while the board is hovered or focused, or always with `show` */
    num?: string;
    /** the unit of num, where num does not say it: the board names it once */
    unit?: string;
    show?: boolean;
    /** what the last round changed */
    gain?: string;
    /** the key reached its target in this round: it lights once */
    filled?: boolean;
    /** in progress: the number on a dark chip; on a small key, a step of Basics, the accent ring */
    work?: boolean;
    /** unlocks next: a dashed edge */
    ahead?: boolean;
    /** locked */
    closed?: boolean;
    /** the action of a click, Enter or Space; without it the key is not a button */
    pick?: () => void;
    /** the click switched it on; none for a key that only opens something */
    picked?: boolean;
    tip?: Tip;
    /** the accessible name; the label by default */
    name?: string;
    /** how many times this key was hit instead of the letter in question */
    slips?: number;
    /** the slow pair this key ends, with its time in ms; `next`: the next round brings more of it */
    pair?: { text: string; next: boolean };
    /** the key's turn when several keys fill at once */
    order?: number;
  }
</script>

<script lang="ts">
  // One key: a letter or the space bar on the board, a step in Basics, an answer of the first visit. It is always a
  // div with a role, never a button that turns into a div: the board keeps its DOM nodes when a screen changes what the
  // keys show, so the fill can animate from the old state to the new one. The fill moves with transform; the light of
  // the next key switches without a transition.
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
    tabindex = 0,
    children,
  }: {
    label: string;
    /** none: a locked key */
    state?: CapState;
    color?: string;
    /** the key to press now: lit, pressed in and with the accent ring */
    now?: boolean;
    bump?: boolean;
    pulse?: boolean;
    /** the space bar: its progress is a line filled from the left */
    across?: boolean;
    /** a small key outside the board, its label centred */
    small?: boolean;
    /** the board's key: its character */
    key?: string;
    /** the tab order of a key; null: it takes no focus */
    tabindex?: number | null;
    children?: Snippet;
  } = $props();

  const open = $derived(!!s && !s.ahead && !s.closed);
  const pick = $derived(s?.pick);
  function act(e: KeyboardEvent) {
    if (!pick || e.repeat || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    pick();
  }
  // 106 %: an empty fill is moved past the edge, or a scaled board would show a line of it
  const left = $derived(open && s?.fill ? `${Math.round((1 - s.fill) * 1000) / 10}%` : "106%");
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex (a key that only has a tip must take the focus to show it) -->
<div
  role={pick ? "button" : key ? "img" : undefined}
  tabindex={pick || key ? tabindex : undefined}
  class="cap"
  class:open={open && !across}
  class:poured={open && !across && (s?.fill ?? 0) > 0.5}
  class:work={s?.work}
  class:ahead={s?.ahead}
  class:filled={s?.filled}
  class:pick
  class:now
  class:across
  class:small
  data-key={key}
  data-lit={(open && key !== " ") || undefined}
  data-fill={open ? (s?.fill ?? 0).toFixed(2) : undefined}
  aria-label={s?.name ?? (key ? label || key : undefined)}
  aria-pressed={pick ? s?.picked : undefined}
  aria-current={s?.work && !key ? "step" : undefined}
  style:--c={color}
  style:--order={s?.order ?? 0}
  onclick={pick}
  onkeydown={act}
  use:hint={s?.tip}
>
  <span class="face">
    {#if across}<span class="way" class:none={!label} aria-hidden="true"><i style:translate="-{left} 0"></i></span>
    {:else}<span class="vessel" aria-hidden="true"><i class="pour" class:full={s?.fill === 1} style:translate="0 {left}"></i></span>{/if}
    {#if label}<span class="legend">{label}</span>{/if}
    {#if s?.gain && !s.pair}<span class="chip gain">{s.gain}</span>{/if}
    {#if s?.num}<span class="num" class:show={s.show}>{s.num}</span>{/if}
    {#if bump}<i class="bump" class:pulse aria-hidden="true"></i>{/if}
    {@render children?.()}
  </span>
</div>

<style>
  .cap {
    --lip: 6px;
    --round: 12px;
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    border-radius: var(--round);
    /* the side is drawn under the face only, so a pressed face shows the tray above it */
    background: linear-gradient(transparent 50%, var(--side) 50%);
    --side: var(--key-side);
    color: var(--key-off);
    font-family: var(--font-ui);
    text-align: left;
  }
  .open {
    --side: var(--open-side);
    color: var(--key-on);
  }
  /* the fill covers the legend: a dark legend for contrast */
  .poured {
    color: var(--on-key);
  }
  /* until the fill has risen to it the legend keeps the colour it has on an empty key. A finished animation does not
     start again when its duration changes back, so a key that was lit does not repeat it */
  .poured .legend,
  .poured .num {
    animation: wait calc(100ms + var(--order) * 28ms) step-end;
  }
  .now .legend,
  .now .num {
    animation-duration: 0s;
  }
  @keyframes wait {
    from,
    to {
      color: var(--key-on);
    }
  }
  .face {
    position: absolute;
    inset: 0 0 var(--lip) 0;
    /* not `inherit`: that would restyle the child on every frame of its parent's animation */
    border-radius: var(--round);
    background: var(--key);
  }
  /* ::after is the highlight on the upper edge; ::before is the light of a key that has just filled */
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
  :global(.playing) .filled > .face::before {
    animation: flash 1100ms var(--ease) calc(420ms + var(--order) * 28ms) backwards;
  }
  @keyframes flash {
    0% {
      opacity: 0;
    }
    30% {
      opacity: 1;
    }
  }
  .open > .face {
    background: var(--open-face);
  }
  .open > .face::after {
    box-shadow: inset 0 1px 0 var(--open-edge);
  }
  .pick {
    cursor: pointer;
  }
  .pick:hover > .face {
    transition: translate 120ms var(--ease);
    translate: 0 -2px;
  }
  .pick:active > .face {
    translate: 0 4px;
  }
  /* clips the fill to the shape of the key */
  .vessel {
    position: absolute;
    inset: 0;
    border-radius: var(--round);
    overflow: hidden;
  }
  /* the fill, with a highlight on its surface */
  .pour {
    position: absolute;
    inset: 0;
    background: var(--poured);
    box-shadow: inset 0 2px 0 var(--surface-line);
    transition:
      translate 720ms var(--ease) calc(var(--order) * 28ms),
      opacity 260ms var(--ease) calc(var(--order) * 28ms);
  }
  .work .pour {
    transition-delay: 0ms;
    transition-duration: 260ms;
  }
  /* full: the key's own upper edge is the surface */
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
  .num {
    position: absolute;
    z-index: 2;
    right: 9px;
    bottom: 17px;
    font: 600 13px/1 var(--font-mono);
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
    opacity: 0;
    transition: opacity 160ms var(--ease);
  }
  .num.show {
    opacity: 1;
  }
  /* on a phone the board is too small to read them; a narrow window of a computer is a zoomed one, where they are big */
  @media (pointer: coarse) and (max-width: 767px) {
    .cap[data-key] .num {
      display: none;
    }
  }
  /* on the key's upper half, clear of the legend and the number */
  .gain {
    position: absolute;
    z-index: 2;
    top: 5px;
    right: 5px;
  }
  :global(.playing) .gain {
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
  /* slow, and it stops after two pulses at full strength */
  .pulse {
    opacity: 1;
    animation: bump 1200ms var(--ease) 3 alternate;
  }
  @keyframes bump {
    from {
      opacity: 0.2;
    }
    to {
      opacity: 1;
    }
  }
  /* the key to press now: lit, pressed in and with the accent ring, as a full key beside it has nearly the same colour;
     its fill still shows */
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
  /* the accent ring says where the typist is: at this key, as the caret is at its letter, or at this step of Basics. It
     is the only outline a key has, so it never has to be told from another one */
  .cap::before {
    content: "";
    position: absolute;
    inset: -4px;
    border-radius: calc(var(--round) + 4px);
    border: 3px solid var(--accent-text);
    opacity: 0;
    pointer-events: none;
  }
  .now::before,
  .small.work::before {
    opacity: 1;
  }
  /* in progress: its number on a chip, as the slow pair the next round brings more of (app.css, chip) */
  .work .num {
    right: 4px;
    bottom: 13px;
    padding: 4px 5px;
    border-radius: 7px;
    background: var(--on-key);
    color: var(--color-accent);
    animation: none;
  }
  /* unlocks next: a dashed outline */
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
  }
  /* the space bar: a centred label above its progress line */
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
    background: var(--track);
    overflow: hidden;
  }
  .way.none {
    opacity: 0;
  }
  .way i {
    position: absolute;
    inset: 0;
    border-radius: 2px;
    background: var(--accent-text);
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
  /* a small key outside the board */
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
  .small.pick:active > .face {
    translate: 0 3px;
  }
  /* forced colours remove every background, and with it the keys: here a key is an outline, its fill a line at its
     level, and the key to press has the system's highlight */
  @media (forced-colors: active) {
    .face {
      outline: 1px solid GrayText;
      outline-offset: -1px;
    }
    .open > .face,
    .pick > .face,
    .across > .face {
      outline-color: CanvasText;
    }
    .ahead > .face {
      outline: none;
    }
    .pour {
      border-top: 3px solid CanvasText;
      background: none;
    }
    .way i {
      forced-color-adjust: none;
      background: CanvasText;
    }
    .now > .face,
    .now:not(.open) > .face {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
    }
    .now .pour {
      border-color: HighlightText;
      background: none;
    }
  }
</style>
