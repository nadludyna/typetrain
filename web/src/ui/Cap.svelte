<script module lang="ts">
  /** What one key shows. */
  export interface CapState {
    /** the key has nothing on it */
    blank?: boolean;
    /** the key is there, without its letter: the typist has to know it */
    unnamed?: boolean;
    /** how much of the key has its colour, from the bottom up, 0 to 1; without it all of it */
    fill?: number;
  }
</script>

<script lang="ts">
  // One key: a letter or the space bar on the board, an answer of the first visit. An open key is tinted in its finger's
  // colour. The board keeps its DOM nodes when a screen changes what the keys show. The
  // light of the next key switches without a transition.
  import type { Snippet } from "svelte";
  import { linear } from "svelte/easing";
  import { fade } from "svelte/transition";
  import { ms } from "../core/motion";

  const HIDE_MS = 600; // a letter to know from memory goes from its key before the eyes
  const PLAIN = "var(--key-plain)"; // no finger's colour

  let {
    label,
    name,
    state: s,
    color = PLAIN,
    now = false,
    bump = false,
    pulse = false,
    across = false,
    key,
    children,
  }: {
    label: string;
    /** the accessible name of a key of the board */
    name?: string;
    /** none: a key that is not in play */
    state?: CapState;
    color?: string;
    /** the key to press now: whole in its colour and pressed in */
    now?: boolean;
    bump?: boolean;
    pulse?: boolean;
    /** the space bar */
    across?: boolean;
    /** the board's key: its character */
    key?: string;
    children?: Snippet;
  } = $props();

  const open = $derived(!!s && !s.blank && (s.fill ?? 1) >= 1);
  const part = $derived(s?.fill !== undefined && !open);
</script>

<div
  role={key && !s?.blank && !s?.unnamed ? "img" : undefined}
  class={["cap", { blank: s?.blank, open: open && !across, part, now, across }]}
  data-key={key}
  data-lit={(open && key !== " ") || undefined}
  data-fill={s?.fill}
  aria-label={s?.blank || s?.unnamed ? undefined : name}
  style:--c={color}
>
  <span class="face">
    {#if s?.fill !== undefined}<i class="fill" style:clip-path="inset({100 - 100 * s.fill}% 0 0)"></i>{/if}
    {#if label && !s?.unnamed}<span class="legend" out:fade={{ duration: s?.unnamed ? ms(HIDE_MS) : 0, easing: linear }}>{label}</span>{/if}
    {#if across}
      <svg class="space" width="30" height="12" viewBox="0 0 24 10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 2v5h20V2" /></svg>
    {/if}
    {#if bump}<i class={["bump", { pulse }]} aria-hidden="true"></i>{/if}
    {@render children?.()}
  </span>
</div>

<style>
  .cap {
    position: relative;
    width: 100%;
    height: 100%;
    border-radius: var(--round);
    /* the side is drawn under the face only, so a pressed face shows the tray above it, and only as high as the face's
       corners leave it in sight: higher, half a pixel of it would show beside the face */
    --low: calc(100% - var(--lip) - var(--round));
    background: linear-gradient(transparent var(--low), var(--side) 0);
    --side: var(--key-side);
    --px: calc(var(--dot) / var(--fit, 1)); /* a pixel of the screen, on a board scaled to its window */
    --down: round(2px, var(--px)); /* how far the key to press is pressed in */
    color: var(--key-off);
    font-family: var(--font-ui);
  }
  .open {
    --side: var(--tint-side);
    color: var(--tint);
  }
  .face {
    position: absolute;
    inset: 0 0 var(--lip) 0;
    /* not `inherit`: that would restyle the child on every frame of its parent's animation */
    border-radius: var(--round);
    background: var(--key);
  }
  /* the highlight on the upper edge */
  .face::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: var(--round);
    pointer-events: none;
    box-shadow: inset 0 1px 0 var(--key-edge);
  }
  .open > .face {
    background: var(--tint-face);
  }
  .open > .face::after {
    box-shadow: inset 0 1px 0 var(--open-edge);
  }
  /* how well the typist has the key: it fills from the bottom up, as in the row of letters over Learn's text */
  .fill {
    position: absolute;
    inset: 0;
    border-radius: var(--round);
    background: var(--tint-face);
    transition: clip-path 200ms var(--ease);
  }
  .part > .face > .fill {
    opacity: 0.6; /* on the way to the whole colour */
  }
  .part {
    color: var(--key-off);
  }
  .now > .face > .fill {
    visibility: hidden; /* the light has the whole key */
  }
  /* where a real key has it: in the corner */
  .legend {
    position: absolute;
    z-index: 2;
    --more: min(var(--label) - 1, 0.25); /* a larger letter goes into the corner, clear of the fingertip */
    top: calc(10px - 16px * var(--more));
    left: calc(12px - 12px * var(--more));
    font-size: calc(22px + 22px * var(--more));
    font-weight: 600;
    line-height: 1;
    text-transform: uppercase;
  }
  .space {
    position: absolute;
    inset: 0;
    margin: auto;
  }
  .bump {
    position: absolute;
    z-index: 2;
    bottom: 4px;
    left: calc(50% - 11px);
    width: 22px;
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
  /* the key to press now: whole in its finger's colour and pressed in. Nothing else on the page is lit */
  .now {
    --side: var(--lit-side);
    color: var(--on-key);
  }
  .now > .face {
    background: var(--lit-face);
    translate: 0 var(--down);
  }
  /* on a light board its colour is close to the others */
  :global(:root[data-theme="light"]) .now > .face::after {
    box-shadow: inset 0 0 0 2px var(--lit-side);
  }
  .now:not(.open, .part) > .face {
    background: var(--lit);
  }
  /* nothing on it: a blank place, as those beside the letters */
  .blank {
    background: var(--well);
  }
  .blank > .face {
    visibility: hidden;
  }
  /* forced colours remove every background, and with it the keys: here a key is an outline, its lines are in the colour of
     the text, and the key to press has the system's highlight */
  @media (forced-colors: active) {
    .face {
      outline: 1px solid GrayText;
      outline-offset: -1px;
    }
    .open > .face,
    .across > .face {
      outline-color: CanvasText;
    }
    .fill {
      forced-color-adjust: none;
      background: Highlight;
      opacity: 0.4;
    }
    .now > .face,
    .now:not(.open) > .face {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
    }
  }
</style>
