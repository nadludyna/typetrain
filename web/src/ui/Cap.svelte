<script module lang="ts">
  import type { Tip } from "./tip";

  /** What one key shows. */
  export interface CapState {
    /** how much of its way to the target is behind the key, 0 to 1; none on a space bar that counts nothing */
    fill?: number;
    /** which side of the key this is: 0 its letter, 1 and on what else it can be. A key that gets another side turns over */
    side?: number;
    /** what stands on that side in place of the letter, and small beside it what it is */
    label?: string;
    caption?: string;
    /** the same place for a unit, which is read after the label: 30 wpm */
    measure?: string;
    /** in place of the label a picture of the board with the key to press lit, or not */
    lamp?: boolean;
    /** a line icon, by its path: in place of the letter, or on the space bar before the label */
    sign?: string;
    /** this side has nothing on it */
    blank?: boolean;
    /** the exact value */
    num?: string;
    /** the unit of num, where num does not say it, small after it */
    unit?: string;
    /** what the last round changed */
    gain?: string;
    /** the key reached its target in this round: it lights once */
    filled?: boolean;
    /** in progress: its number and its line are in the accent */
    work?: boolean;
    /** unlocks next: a dashed edge, and in it as much of a line as is done of the way to it */
    ahead?: boolean;
    /** locked */
    closed?: boolean;
    /** the action of a click, Enter or Space; without it the key is not a button */
    pick?: () => void;
    /** the click switched it on; none for a key that only opens something */
    picked?: boolean;
    /** the space bar is the one thing to press on the screen: whole in the accent */
    strong?: boolean;
    tip?: Tip;
    /** the accessible name; the label by default */
    name?: string;
    /** how many times this key was hit instead of the letter in question */
    slips?: number;
    /** the weak pair this key ends, with its time in ms or its mistakes; `next`: the next round brings more of it */
    pair?: { text: string; next: boolean };
  }
</script>

<script lang="ts">
  // One key: a letter or the space bar on the board, a letter in the stats, an answer of the first visit. Its progress
  // runs from left to right: along the key's side under the face, and on the space bar under its label. It is always a div with a role, never a button that turns into a div: the board keeps its DOM nodes when a
  // screen changes what the keys show, so the line runs on from the old state to the new one. It moves with transform;
  // the light of the next key switches without a transition.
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
    miss = false,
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
    /** the key to press now: whole in its colour and pressed in */
    now?: boolean;
    /** the wrong key pressed last: whole in red and pressed in */
    miss?: boolean;
    bump?: boolean;
    pulse?: boolean;
    /** the space bar */
    across?: boolean;
    /** a small key outside the board, its label centred */
    small?: boolean;
    /** the board's key: its character */
    key?: string;
    /** the tab order of a key; null: it takes no focus */
    tabindex?: number | null;
    children?: Snippet;
  } = $props();

  // The side that is up. A key turns on its long axis. Both of its sides are drawn before it moves: the old one, a copy
  // that lies over the key, goes up to its edge, and the new one comes down from there. So the whole board is laid out
  // once, and nothing but the compositor works while it turns
  const UP_MS = 130;
  const DOWN_MS = 210;
  const GONE_MS = 520; // the last key is down: all the copies go at once
  const edge = (deg: number) => ({ transform: `perspective(420px) rotateX(${deg}deg)` });
  const s = $derived(given);
  const up = $derived(given?.side ?? 0);
  let cap = $state<HTMLElement>();
  let lay = untrack(() => up);
  $effect.pre(() => {
    const way = Math.sign(up - lay);
    lay = up;
    const key = cap;
    if (!way || !key || reduced()) return;
    const old = key.cloneNode(true);
    if (!(old instanceof HTMLElement)) return;
    for (const { name } of [...old.attributes]) if (name !== "class" && name !== "style") old.removeAttribute(name);
    old.setAttribute("aria-hidden", "true");
    old.classList.add("old");
    const delay = untrack(() => turns);
    key.after(old);
    const goes = [
      old.animate([edge(0), edge(90 * way)], { duration: UP_MS, delay, easing: "cubic-bezier(0.5, 0, 0.9, 0.7)", fill: "both" }),
      key.animate([edge(-90 * way), edge(0)], { duration: DOWN_MS, delay: delay + UP_MS, easing: "cubic-bezier(0.1, 0.4, 0.3, 1)", fill: "backwards" }),
    ];
    const timer = setTimeout(() => old.remove(), GONE_MS);
    return () => {
      clearTimeout(timer);
      old.remove();
      for (const go of goes) go.cancel();
    };
  });

  const label = $derived(s?.label ?? (s?.sign && !across ? "" : letter));
  const open = $derived(!!s && !s.ahead && !s.closed && !s.blank);
  const chosen = $derived(up > 0 && s?.picked);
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
  // 106 %: what has not left is moved past the edge, or a scaled board would show a line of it
  const left = $derived((open || s?.ahead) && s?.fill ? `${Math.round((1 - s.fill) * 1000) / 10}%` : "106%");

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
  class="cap"
  class:turned={up > 0}
  class:picked={chosen}
  class:blank={s?.blank}
  class:open={open && !across}
  class:work={s?.work}
  class:ahead={s?.ahead}
  class:filled={s?.filled}
  class:pick
  class:now
  class:miss
  class:across
  class:strong={s?.strong}
  class:small
  data-key={key}
  data-lit={(open && key !== " ") || undefined}
  data-fill={open ? (s?.fill ?? 0).toFixed(2) : undefined}
  aria-label={s?.blank ? undefined : (s?.name ?? (key ? label || key : undefined))}
  aria-pressed={pick ? s?.picked : undefined}
  style:--c={chosen || s?.strong ? "var(--yellow)" : up ? PLAIN : color}
  onclick={pick && clicked}
  onkeydown={act}
  use:hint={s?.tip}
>
  <!-- the other side comes up as far as it is: the turn is the motion -->
  {#if !across}{#key up}<span class="rail" class:bare={!s?.fill} aria-hidden="true"><i style:translate="-{left} 0"></i></span>{/key}{/if}
  {#if s?.ahead}<svg class="edge" aria-hidden="true"><rect pathLength="24" /></svg>{/if}
  <span class="face">
    {#if across}
      <!-- the settings' line and the round's count are two values: the one does not glide into the other -->
      <span class="way" class:none={!label || s?.fill === undefined} aria-hidden="true">{#key `${!!s?.sign} ${trip}`}<i style:translate="{(behind - 1) * 100}% 0"></i>{/key}</span>
    {/if}
    {#if s?.caption}<span class="caption">{s.caption}</span>{/if}
    {#if label || s?.sign}<span class="legend" class:alone={!label} class:endless={label === "∞"}
        >{#if s?.sign}<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
            ><path d={s.sign} /></svg
          >{/if}{label}</span
      >{/if}
    {#if s?.lamp !== undefined}<svg class="lamp" class:lit={s.lamp} width="56" height="26" viewBox="0 0 56 26" aria-hidden="true"
        ><rect x="0" y="4" width="16" height="18" rx="4" /><rect class="press" x="20" y="4" width="16" height="18" rx="4" /><rect x="40" y="4" width="16" height="18" rx="4" /></svg
      >{/if}
    {#if s?.measure}<span class="caption">{s.measure}</span>{/if}
    {#if s?.gain && !s.pair && !s.slips}<span class="chip gain">{s.gain}</span>{/if}
    {#if s?.num}<span class="num">{s.num}{#if s.unit}<small>{s.unit}</small>{/if}</span>{/if}
    {#if bump && !up}<i class="bump" class:pulse aria-hidden="true"></i>{/if}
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
  /* the side that turns away, over the one that comes */
  .cap:global(.old) {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .open {
    --side: transparent; /* its rail is there */
    color: var(--key-on);
  }
  .face {
    position: absolute;
    inset: 0 0 var(--lip) 0;
    /* not `inherit`: that would restyle the child on every frame of its parent's animation */
    border-radius: var(--round);
    background: var(--key);
  }
  /* ::after is the highlight on the upper edge, ::before the light of a key that has just arrived */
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
  /* what a round changed goes over the board from left to right (--col). Half the light: whole, the letter
     would vanish in it */
  :global(.playing) .filled > .face::before {
    animation: flash 1100ms var(--ease) calc(420ms + var(--col) * 60ms) backwards;
  }
  @keyframes flash {
    0% {
      opacity: 0;
    }
    30% {
      opacity: 0.5;
    }
  }
  /* the letter's own line: the key's side is its rail, and the brighter part of it is behind */
  .rail {
    position: absolute;
    inset: calc(100% - var(--lip) - var(--round)) 0 0;
    display: none;
    border-radius: 0 0 var(--round) var(--round);
    background: var(--rail);
    overflow: hidden;
  }
  .open > .rail {
    display: block;
  }
  .rail i {
    position: absolute;
    inset: 0;
    background: var(--open-side);
    transition:
      translate 720ms var(--ease),
      opacity 260ms var(--ease);
  }
  .work > .rail i {
    background: var(--accent-line);
    transition-duration: 260ms;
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
  .pick > .face {
    transition: translate 120ms var(--ease);
  }
  .pick:hover > .face {
    translate: 0 -2px;
  }
  .pick:active > .face {
    translate: 0 4px;
  }
  /* where a real key has it: in the corner, with its number under it */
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
  .num {
    position: absolute;
    z-index: 2;
    bottom: 12px;
    left: 12px;
    color: var(--key-num);
    font: 500 14px/1 var(--font-mono);
    letter-spacing: -0.02em;
    transition: opacity 180ms var(--ease);
  }
  .num small {
    margin-left: 3px;
    font: 500 12px/1 var(--font-ui);
    letter-spacing: 0;
  }
  /* in the other corner, clear of the letter and its number */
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
  .now > .rail {
    background: var(--lit-side);
  }
  .now > .rail i {
    opacity: 0;
    transition: none;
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
  .miss > .rail {
    background: var(--side);
  }
  .miss > .rail i {
    opacity: 0;
    transition: none;
  }
  .miss > .face {
    background: var(--bad);
    translate: 0 var(--down);
  }
  .work .num {
    color: var(--accent-text);
  }
  .now .num {
    color: inherit;
  }
  /* the other side says a value, in the type of the numbers, and small above it what it counts. All of them can be chosen,
     so all are in the ink */
  .turned.pick {
    color: var(--ink);
  }
  .turned .legend {
    top: auto;
    bottom: 14px;
    font: 600 20px/1 var(--font-mono);
    letter-spacing: -0.03em;
    word-spacing: -0.3em;
    text-transform: none;
  }
  /* the one sign its type draws half as big as a digit */
  .turned .endless {
    bottom: 7px;
    font-size: 30px;
  }
  .turned .alone {
    inset: 0;
    display: grid;
    place-items: center;
  }
  /* with a word over it the sign stands where the values do */
  .caption + .alone {
    inset: auto auto 13px 6px;
  }
  .caption {
    position: absolute;
    z-index: 2;
    bottom: 12px;
    left: 12px;
    font-size: 12px;
    font-weight: 600;
    line-height: 1;
    letter-spacing: -0.02em;
    white-space: nowrap;
    text-transform: lowercase;
  }
  /* smaller than the other captions: at 12px "top words" nearly fills its key, and a browser that fits the letters to
     whole pixels draws it 1-2px wider */
  .turned .caption {
    top: 9px;
    bottom: auto;
    font-size: 11.5px;
  }
  /* three keys of a board, the middle one as the board shows the key to press: dark */
  .lamp {
    position: absolute;
    bottom: 11px;
    left: 12px;
    fill: color-mix(in srgb, currentColor 32%, transparent);
  }
  .lamp.lit .press {
    fill: currentColor;
  }
  /* the setting in use is whole in the accent, and pressed in */
  .turned > .face {
    transition: translate 120ms var(--ease);
  }
  .picked.cap {
    --side: transparent;
    color: var(--on-key);
  }
  .picked > .rail {
    display: none;
  }
  .picked > .face {
    background: var(--whole);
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
  /* unlocks next: a dashed outline, as tall as the keys beside it with their sides. Drawn, as a dashed border has other
     dashes at its corners: 24 of them all the way round, with one in the middle of every side */
  .ahead {
    --side: transparent;
    color: var(--sub);
  }
  .ahead > .face {
    background: none;
  }
  .ahead > .face::after {
    box-shadow: none;
  }
  .edge {
    --thick: 2px;
    --from: 0.04; /* how far into a dash the line starts, at the end of its first corner */
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .edge rect {
    x: calc(var(--thick) / 2);
    y: calc(var(--thick) / 2);
    width: calc(100% - var(--thick));
    height: calc(100% - var(--thick));
    rx: calc(var(--round) - var(--thick) / 2);
    fill: none;
    stroke: var(--faint);
    stroke-width: var(--thick);
    stroke-dasharray: 0.56 0.44;
    stroke-dashoffset: var(--from);
  }
  /* its line, between the dashes and what the key says */
  .ahead > .rail {
    inset: auto 12px 8px;
    height: 4px;
    display: block;
    border-radius: 2px;
    background: var(--ghost);
  }
  .ahead > .rail i {
    background: var(--accent-line);
  }
  .ahead > .bare {
    display: none;
  }
  /* the space bar: a centred label above its line */
  .across {
    color: var(--ink);
  }
  .strong {
    --side: oklch(from var(--c) 0.5 calc(c * 0.8) h);
    color: var(--on-key);
  }
  .strong > .face {
    background: var(--whole);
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
    top: 16px;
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
    border-radius: inherit;
    background: var(--accent-line);
    transition: translate 260ms var(--ease);
  }
  /* a small key outside the board */
  .small .legend {
    top: calc(50% - 7px);
    bottom: auto;
    left: 0;
    width: 100%;
    text-align: center;
    font: 600 14px/1 var(--font-mono);
    text-transform: none;
  }
  .small > .edge {
    --thick: 1.5px;
    --from: 0.91;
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
    .ahead > .face {
      outline: none;
    }
    .edge rect {
      stroke: CanvasText;
    }
    .rail i,
    .way i {
      forced-color-adjust: none;
      background: CanvasText;
    }
    .now > .face,
    .now:not(.open) > .face,
    .strong > .face,
    .picked > .face {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
    }
    .miss > .face {
      outline-style: dashed;
      outline-width: 3px;
    }
    .picked > .face {
      background: CanvasText;
      color: Canvas;
    }
  }
</style>
