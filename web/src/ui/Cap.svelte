<script module lang="ts">
  import type { Tip } from "./tip";

  /** What one key shows. */
  export interface CapState {
    /** progress to the key's target, 0 to 1; none on a space bar that counts nothing */
    fill?: number;
    /** which side of the key this is: 0 its letter, 1 and on what else it can be. A key that gets another side turns over */
    side?: number;
    /** what stands on that side in place of the letter, and small above it what it is: a caption is read before it (top
     * 200), a measure after it (30 words) */
    label?: string;
    caption?: string;
    measure?: string;
    /** a line icon, by its path: in place of the letter, or on the space bar before the label */
    sign?: string;
    /** this side has nothing on it */
    blank?: boolean;
    /** the label is good or bad news: in the accent or in red */
    tone?: "good" | "bad";
    /** the exact value; visible while the board is hovered or focused, or always with `show` */
    num?: string;
    /** the unit of num, where num does not say it: the board names it once */
    unit?: string;
    show?: boolean;
    /** what the last round changed */
    gain?: string;
    /** the key reached its target in this round: it lights once */
    filled?: boolean;
    /** in progress: the number on a dark chip; a small key, a step of Basics, is pressed in, in the accent */
    work?: boolean;
    /** unlocks next: a dashed edge, and as much of it filled as is done of the way to it */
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
  }
</script>

<script lang="ts">
  // One key: a letter or the space bar on the board, a step in Basics, an answer of the first visit. It is always a
  // div with a role, never a button that turns into a div: the board keeps its DOM nodes when a screen changes what the
  // keys show, so the fill can animate from the old state to the new one. The fill moves with transform; the light of
  // the next key switches without a transition.
  import { type Snippet, untrack } from "svelte";
  import { EASE, reduced } from "../core/motion";
  import { once } from "./once";
  import { tip as hint } from "./tip";

  const PLAIN = "var(--key-plain)"; // no finger's colour

  let {
    label: letter,
    state: given,
    color = PLAIN,
    turns = 0,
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
    /** ms until the key turns to its other side, so that the board turns over as a wave */
    turns?: number;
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

  // The side that is up. A key turns on its long axis: it shows the old side until it stands on its edge, where nobody can
  // see it, and there it becomes the new one
  const EDGE_MS = 70;
  const DOWN_MS = 300;
  const FLAT = "perspective(420px) rotateX(0deg)";
  const edge = (deg: number) => `perspective(420px) rotateX(${deg}deg)`;
  const side = $derived(given?.side ?? 0);
  let up = $state(untrack(() => side));
  let seen: CapState | undefined;
  const s = $derived(side === up ? (seen = given) : seen);
  let cap = $state<HTMLElement>();
  $effect(() => {
    const to = side;
    if (to === up) return;
    if (reduced() || !cap) {
      up = to;
      return;
    }
    const key = cap;
    const way = to > up ? 1 : -1;
    const lifts = key.animate([{ transform: FLAT }, { transform: edge(90 * way) }], { duration: EDGE_MS, delay: untrack(() => turns), fill: "forwards" });
    lifts.onfinish = () => {
      up = to;
      key.animate([{ transform: edge(-90 * way) }, { transform: FLAT }], { duration: DOWN_MS, easing: EASE });
    };
    return () => lifts.cancel();
  });

  const label = $derived(s?.label ?? (s?.sign && !across ? "" : letter));
  const open = $derived(!!s && !s.ahead && !s.closed && !s.blank);
  const chosen = $derived(small ? s?.work : up > 0 && s?.picked);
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
  // 106 %: an empty fill is moved past the edge, or a scaled board would show a line of it
  const left = $derived((open || s?.ahead) && s?.fill ? `${Math.round((1 - s.fill) * 1000) / 10}%` : "106%");
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex (a key that only has a tip must take the focus to show it) -->
<div
  bind:this={cap}
  role={pick ? "button" : key && !s?.blank ? "img" : undefined}
  tabindex={pick || key ? tabindex : undefined}
  class="cap"
  class:turned={up > 0}
  class:picked={chosen}
  class:plain={!chosen && (up > 0 || color === PLAIN)}
  class:blank={s?.blank}
  class:open={open && !across}
  class:poured={open && !across && (s?.fill ?? 0) > 0.5}
  class:work={s?.work}
  class:ahead={s?.ahead}
  class:filled={s?.filled}
  class:pick
  class:now={now && side === up}
  class:across
  class:small
  data-key={key}
  data-lit={(open && key !== " ") || undefined}
  data-fill={open ? (s?.fill ?? 0).toFixed(2) : undefined}
  aria-label={s?.blank ? undefined : (s?.name ?? (key ? label || key : undefined))}
  aria-pressed={pick ? s?.picked : undefined}
  aria-current={s?.work && !key ? "step" : undefined}
  style:--c={chosen ? "var(--color-accent)" : up ? PLAIN : color}
  onclick={pick && clicked}
  onkeydown={act}
  use:hint={s?.tip}
>
  <span class="face">
    {#if across}
      <!-- the settings' line and the round's count are two values: the one does not glide into the other -->
      <span class="way" class:none={!label || s?.fill === undefined} aria-hidden="true">{#key !!s?.sign}<i style:translate="-{left} 0"></i>{/key}</span>
    {:else}
      <!-- the other side comes up as full as it is: the turn is the motion -->
      {#key up}<span class="vessel" aria-hidden="true"><i class="pour" class:full={s?.fill === 1} style:translate="0 {left}"></i></span>{/key}
    {/if}
    {#if s?.caption}<span class="caption">{s.caption}</span>{/if}
    {#if label || s?.sign}<span class="legend {s?.tone ?? ''}" class:alone={!label} class:endless={label === "∞"}
        >{#if s?.sign}<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
            ><path d={s.sign} /></svg
          >{/if}{label}</span
      >{/if}
    {#if s?.measure}<span class="caption">{s.measure}</span>{/if}
    {#if s?.gain && !s.pair}<span class="chip gain">{s.gain}</span>{/if}
    {#if s?.num}<span class="num" class:show={s.show}>{s.num}</span>{/if}
    {#if bump && !up}<i class="bump" class:pulse aria-hidden="true"></i>{/if}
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
  .poured .legend {
    animation: wait 100ms step-end;
  }
  .now .legend {
    animation-duration: 0s;
  }
  /* the other side comes up filled, and so does the letter after it; a small key changes at once */
  .turned .legend,
  .small .legend {
    animation: wait 0s step-end;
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
  /* what a round changed goes over the board from left to right (--col), as its light does (typing/Keyboard.svelte) */
  :global(.playing) .filled > .face::before {
    animation: flash 1100ms var(--ease) calc(420ms + var(--col) * 60ms) backwards;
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
      translate 720ms var(--ease),
      opacity 260ms var(--ease);
  }
  .work .pour {
    transition-duration: 260ms;
  }
  /* a choice that moves to another key is no progress: it does not pour */
  .turned .pour,
  .small .pour {
    transition: none;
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
    transition: opacity 180ms var(--ease);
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
    animation: gain 420ms var(--ease) calc(240ms + var(--col) * 60ms) backwards;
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
  /* the accent ring says where the typist is: at this key, as the caret is at its letter. It is the only outline a key
     has, so it never has to be told from another one */
  .cap::before {
    content: "";
    position: absolute;
    inset: -4px;
    border-radius: calc(var(--round) + 4px);
    border: 3px solid var(--accent-text);
    opacity: 0;
    pointer-events: none;
  }
  .now::before {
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
  }
  /* the other side says a value, in the type of the numbers, and small above it what it counts */
  .turned .legend {
    font: 600 20px/1 var(--font-mono);
    letter-spacing: -0.03em;
    text-transform: none;
  }
  /* the one sign its type draws half as big as a digit */
  .turned .endless {
    bottom: 8px;
    font-size: 32px;
  }
  .turned .alone {
    inset: 0;
    display: grid;
    place-items: center;
  }
  .caption {
    position: absolute;
    z-index: 2;
    top: 9px;
    left: 11px;
    font-size: 12px;
    font-weight: 600;
    line-height: 1;
    letter-spacing: -0.02em;
    white-space: nowrap;
    text-transform: lowercase;
  }
  /* the one in use, a setting or a step: pressed in, in the accent */
  .turned > .face,
  .small > .face {
    transition: translate 120ms var(--ease);
  }
  .picked {
    --side: transparent;
  }
  .picked > .face,
  .picked.pick:hover > .face {
    translate: 0 calc(var(--lip) - 2px);
  }
  /* nothing on this side: a blank place, as those beside the letters */
  .blank {
    background: var(--well);
  }
  .blank > .face {
    visibility: hidden;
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
  .ahead .vessel {
    inset: 3px;
    border-radius: calc(var(--round) - 3px);
  }
  .ahead .pour {
    background: color-mix(in srgb, var(--key-plain) 30%, transparent);
    box-shadow: none;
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
    word-spacing: -0.15em; /* a space as wide as a letter is a hole between words this short */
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
  .face:has(> .none) .legend {
    top: 16px;
  }
  .across .legend.good {
    color: var(--accent-text);
  }
  .across .legend.bad {
    color: var(--bad);
  }
  .across svg {
    display: inline-block;
    margin: -3px 9px 0 0;
    vertical-align: middle;
    opacity: 0.7;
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
    .now:not(.open) > .face,
    .picked > .face {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
    }
    .now .pour {
      border-color: HighlightText;
      background: none;
    }
    .picked > .face {
      background: CanvasText;
      color: Canvas;
    }
  }
</style>
