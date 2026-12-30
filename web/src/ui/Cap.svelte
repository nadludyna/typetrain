<script module lang="ts">
  import type { Tip } from "./tip";

  /** What one key shows. */
  export interface CapState {
    /** on the space bar: how much of what it counts is behind, 0 to 1; none where it counts nothing */
    fill?: number;
    /** how much of the way to the speed goal its letter has behind it, 0 to 1: the key is filled so high */
    charge?: number;
    /** what stands on the key in place of its letter */
    label?: string;
    /** the key has nothing on it */
    blank?: boolean;
    /** its letter has just opened: it comes up out of the board once (typing/Keyboard.svelte) */
    arrived?: boolean;
    /** locked */
    closed?: boolean;
    /** the action of a click, Enter or Space; without it the key is not a button */
    pick?: () => void;
    /** the space bar is the one thing to press on the screen: whole in the accent */
    strong?: boolean;
    tip?: Tip;
    /** the accessible name; the label by default */
    name?: string;
  }
</script>

<script lang="ts">
  // One key: a letter or the space bar on the board, an answer of the first visit. An open key is tinted in its finger's
  // colour, on a board that shows the fingers. The space bar of a game counts what is left of it, on a line under its label. A key is always a div
  // with a role, never a button that turns into a div: the board keeps its DOM nodes when a screen changes what the keys
  // show. The light of the next key switches without a transition.
  import type { Snippet } from "svelte";
  import { once } from "./once";
  import { tip as hint } from "./tip";

  const PLAIN = "var(--key-plain)"; // no finger's colour

  let {
    label: letter,
    state: s,
    color = PLAIN,
    now = false,
    miss = false,
    bump = false,
    pulse = false,
    across = false,
    key,
    tabindex = 0,
    children,
  }: {
    label: string;
    /** none: a locked key */
    state?: CapState;
    color?: string;
    /** the key to press now: whole in its colour and pressed in */
    now?: boolean;
    /** the wrong key pressed last: whole in red and pressed in */
    miss?: boolean;
    bump?: boolean;
    pulse?: boolean;
    /** the space bar */
    across?: boolean;
    /** the board's key: its character */
    key?: string;
    /** the tab order of a key; null: it takes no focus */
    tabindex?: number | null;
    children?: Snippet;
  } = $props();

  let cap = $state<HTMLElement>();
  const label = $derived(s?.label ?? letter);
  const open = $derived(!!s && !s.closed && !s.blank);
  const pick = $derived(s?.pick);
  const press = once(() => pick?.());
  /** clicked: the mouse leaves no focus on the key, or the next Space would be this key's and not the page's. */
  function clicked(e: MouseEvent) {
    press(e);
    if (!cap?.matches(":focus-visible")) cap?.blur();
  }
  function act(e: KeyboardEvent) {
    if (!pick || e.repeat || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    pick();
  }
  // the line on the space bar never runs backwards: where less is done than before, as in a new round, another one stands
  // in its place at once
  const behind = $derived(s?.fill ?? 0);
  let ran = 0;
  let trips = 0;
  const trip = $derived.by(() => {
    if (behind < ran) trips++;
    ran = behind;
    return trips;
  });
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex (a key that only has a tip must take the focus to show it) -->
<div
  bind:this={cap}
  role={pick ? "button" : key && !s?.blank ? "img" : undefined}
  tabindex={pick || key ? tabindex : undefined}
  class={["cap", { charged: s?.charge === 1, blank: s?.blank, open: open && !across, pick, now, miss, across, strong: s?.strong }]}
  data-key={key}
  data-lit={(open && key !== " ") || undefined}
  aria-label={s?.blank ? undefined : (s?.name ?? (key ? label || key : undefined))}
  style:--c={color}
  onclick={pick && clicked}
  onkeydown={act}
  {@attach hint(() => s?.tip)}
>
  <span class="face">
    {#if across}
      <span class={["way", { none: !label || s?.fill === undefined }]} aria-hidden="true">{#key trip}<i style:translate="{(behind - 1) * 100}% 0"></i>{/key}</span>
    {/if}
    {#if s?.charge !== undefined}<i class="charge" style:clip-path="inset({(1 - s.charge) * 100}% 0 0)"></i>{/if}
    {#if label}<span class="legend">{label}</span>{/if}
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
  /* a letter on its way to the speed goal fills its key, all in one colour; at the goal the whole key has it */
  .charge {
    position: absolute;
    inset: 0;
    border-radius: var(--round);
    background: oklch(from var(--speed) var(--charge));
    transition: clip-path 700ms var(--ease);
  }
  .now .charge,
  .miss .charge {
    visibility: hidden;
  }
  .charged:not(.now, .miss) {
    --side: oklch(from var(--speed) var(--charge-side));
    color: oklch(from var(--speed) var(--charge-ink));
  }
  .pick {
    cursor: pointer;
  }
  .pick > .face {
    transition: translate 120ms var(--ease);
  }
  .pick:hover > .face {
    translate: 0 -2px;
  }
  .pick:active > .face {
    translate: 0 4px;
  }
  /* where a real key has it: in the corner */
  .legend {
    position: absolute;
    z-index: 2;
    top: 10px;
    left: 12px;
    font-size: 22px;
    font-weight: 600;
    line-height: 1;
    text-transform: uppercase;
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
  }
  .now > .face,
  .now.pick:hover:not(:active) > .face {
    translate: 0 var(--down);
  }
  .now:not(.open) > .face {
    background: var(--lit);
  }
  .miss {
    --side: color-mix(in srgb, var(--bad) 60%, #141417);
    color: var(--paper);
  }
  .miss > .face {
    background: var(--bad);
    translate: 0 var(--down);
  }
  /* nothing on it: a blank place, as those beside the letters */
  .blank {
    background: var(--well);
  }
  .blank > .face {
    visibility: hidden;
  }
  /* the space bar: a centred label above its line */
  .across {
    color: var(--ink);
  }
  .strong {
    --side: var(--accent-side);
    color: var(--on-accent);
  }
  .strong > .face {
    background: var(--accent);
  }
  .across.strong .legend {
    font-weight: 600;
  }
  .across .legend {
    top: 14px;
    bottom: auto;
    left: 0;
    width: 100%;
    text-align: center;
    font: 500 16px/1 var(--font-ui);
    font-variant-numeric: tabular-nums; /* a count does not move while it runs */
    text-transform: none;
  }
  .way {
    position: absolute;
    right: 14px;
    bottom: 7px;
    left: 14px;
    height: 4px;
    border-radius: 2px;
    background: var(--groove);
    overflow: hidden;
  }
  .way.none {
    opacity: 0;
  }
  .face:has(> .none) .legend {
    top: calc(50% - 8px);
  }
  .way i {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: var(--accent-line);
    transition: translate 260ms var(--ease);
  }
  /* forced colours remove every background, and with it the keys: here a key is an outline, its lines are in the colour of
     the text, and the key to press has the system's highlight */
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
    .way i {
      forced-color-adjust: none;
      background: CanvasText;
    }
    .now > .face,
    .now:not(.open) > .face,
    .strong > .face {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
    }
    .miss > .face {
      outline-style: dashed;
      outline-width: 3px;
    }
  }
</style>
