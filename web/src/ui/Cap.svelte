<script module lang="ts">
  /** What one key shows. */
  export interface CapState {
    /** the key has nothing on it */
    blank?: boolean;
    /** locked */
    closed?: boolean;
    /** the letter to be found from memory: the key keeps its colour and has no letter on it */
    secret?: boolean;
  }
</script>

<script lang="ts">
  // One key: a letter or the space bar on the board, an answer of the first visit. An open key is tinted in its finger's
  // colour, on a board that shows the fingers. The board keeps its DOM nodes when a screen changes what the keys show. The
  // light of the next key switches without a transition.
  import type { Snippet } from "svelte";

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
    /** none: a locked key */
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

  const open = $derived(!!s && !s.closed && !s.blank);
</script>

<div
  role={key && !s?.blank ? "img" : undefined}
  class={["cap", { blank: s?.blank, open: open && !across, now, across }]}
  data-key={key}
  data-lit={(open && key !== " ") || undefined}
  aria-label={s?.blank ? undefined : name}
  style:--c={color}
>
  <span class="face">
    {#if label && !s?.secret}<span class="legend">{label}</span>{/if}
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
    --side: var(--open-side, var(--tint-side));
    color: var(--open-ink, var(--tint));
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
  }
  .face::after {
    box-shadow: inset 0 1px 0 var(--key-edge);
  }
  .open > .face {
    background: var(--open-top, var(--tint-face));
  }
  .open > .face::after {
    box-shadow: inset 0 1px 0 var(--open-edge);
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
    transition: none;
    translate: 0 var(--down);
  }
  .now:not(.open) > .face {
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
    .now > .face,
    .now:not(.open) > .face {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
    }
  }
</style>
