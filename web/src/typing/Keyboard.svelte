<script module lang="ts">
  // sizes in px: the tray holds KEYS keys with their gaps. A quarter of PITCH, by which the rows are set off, is a whole
  // number, so every key is as wide as the next one and all the gaps are alike
  const KEYS = 11.5;
  export const PITCH = 80;
  const GAP = 8;
  const PAD = 14;
  const ROW = 78;
  const TALL = ROW - GAP;
  const FOOT = 54; // height of the space bar's row
  /** The size of the drawing. main.ts gives it to the styles too, as --board-w and --board-h. */
  export const WIDTH = 2 * PAD + KEYS * PITCH - GAP;
  export const HEIGHT = 2 * PAD + 3 * ROW + FOOT;
</script>

<script lang="ts">
  // Draws the keyboard: the letters in their real stagger and the space bar, on one tray, with plates where a real
  // keyboard has other keys: blank, or with the corner's key and, beside the space bar, the two hands. A hand
  // (ui/Hand.svelte) says which finger types the key pointed at or to press now, and a click on it
  // colours every key by its finger. caps says what each key shows (typing/caps.ts). The next key is lit, a pressed key
  // moves down. `born` plays the animation of a letter that has just unlocked. The keys are one tab stop; the arrow keys
  // move between them, and a focused key shows its tip. A screen that explains the keys itself gets the key pointed at,
  // focused or pressed in `aim` instead, and there are no tips; Enter then does what a click on it does.
  import { type Snippet, tick } from "svelte";
  import { fade } from "svelte/transition";
  import type { Layout } from "../core/api-types";
  import { homeKey, letterOf } from "../core/keys";
  import { EASE, ms, reduced } from "../core/motion";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Cap, { type CapState } from "../ui/Cap.svelte";
  import Hand from "../ui/Hand.svelte";
  import { once } from "../ui/once";
  import { tip } from "../ui/tip";
  import { type Space, spaceName } from "./boardState.svelte";
  import type { Caps } from "./caps";

  let {
    layout,
    caps,
    next = "",
    pulse = false,
    map = false,
    mapped = false,
    turnMap,
    finger = "",
    points = false,
    over = $bindable(""),
    space,
    born = "",
    wave = false,
    playing = false,
    counted = false,
    only = "",
    explained = false,
    aim = $bindable(""),
    aimed = "",
    corner,
  }: {
    layout: Layout;
    caps: Caps;
    next?: string;
    /** pulses the bumps on F and J */
    pulse?: boolean;
    /** colours every key by its finger */
    map?: boolean;
    /** the map was asked for: it comes a moment later (VIEW_MS), and it lies aside while a screen explains the keys */
    mapped?: boolean;
    /** a click on a hand; none where there is no map to show */
    turnMap?: () => void;
    /** the finger that the hands point out, by its code */
    finger?: string;
    /** the hands point one out: the others step back, also in the moment between two */
    points?: boolean;
    /** the key under the pointer or with the focus, until a key is pressed */
    over?: string;
    space?: Space;
    /** a letter that has just unlocked */
    born?: string;
    /** runs a light over the keys well on their way while `playing` */
    wave?: boolean;
    /** plays the one-time animations: keys that arrived, their changes, the wave */
    playing?: boolean;
    /** hides the space bar's label on a phone */
    counted?: boolean;
    /** the keys that stay bright while the rest are dimmed; "" for all */
    only?: string;
    /** the screen explains the key in `aim`; whether there is anything to say about that key is not checked here */
    explained?: boolean;
    aim?: string;
    /** the key explained now: `aim` after the limit on brightness changes, "" when nothing is known about it */
    aimed?: string;
    /** the key left of Q */
    corner?: Snippet;
  } = $props();

  const KEEP = [10, 10, 10, 1]; // keys drawn in each row
  const TAB = 0.75; // the width of the corner's key, which is Tab on a real keyboard, in keys: Q stands after it
  // the space bar's place on a real keyboard, in keys: from C to the comma
  const SPACE = { x: TAB + 2.25, w: 6.25 };
  // the plates of each row: [start, width] in keys, and what has its place there; "unit" is that of the numbers on the keys
  const WELLS: [number, number, ("corner" | "unit" | "left" | "right")?][][] = [
    [[0, TAB, "corner"], [TAB + 10, 0.75, "unit"]],
    [[0, 1], [TAB + 10.25, 0.5]],
    [[0, 1.5]],
    [[0, 1.5], [1.5, 1.5, "left"], [9.25, 1.25, "right"], [10.5, 1]],
  ];
  const wells = WELLS.flatMap((row, r) => row.map(([x, w, of]) => ({ of, x: PAD + x * PITCH, y: PAD + r * ROW, w: w * PITCH - GAP, h: r === 3 ? FOOT : TALL })));

  const keys = $derived(
    layout.rows.flatMap((row, r) => {
      let x = TAB + (layout.offsets[r] ?? 0);
      return row.slice(0, KEEP[r]).map((k) => {
        const [at, wide] = k.char === " " ? [SPACE.x, SPACE.w] : [x, 1];
        x += 1;
        return {
          char: k.char,
          finger: k.finger,
          home: !!k.home,
          color: layout.fingers[k.finger]?.color ?? "",
          x: PAD + at * PITCH,
          y: PAD + r * ROW,
          w: wide * PITCH - GAP,
          h: k.char === " " ? FOOT : TALL,
          col: at,
          // the board turns over as a wave, from the space bar up and out
          turns: (2 - r) * 50 + Math.abs(at + wide / 2 - SPACE.x - SPACE.w / 2) * 9,
        };
      });
    }),
  );
  // a sign's key is a blank plate, as the other keys that teach nothing here, until a screen has something to show on it:
  // the ; of Basics, a setting, how often it was hit by mistake
  const plate = (ch: string) => !caps[ch] && !/^[a-z ]$/.test(ch);
  // the finger map: every key is whole in its colour and its name says the finger. A click still picks the letter, and the
  // ring shows it
  const inColour = (k: { char: string; finger: string }): CapState => {
    const { pick, picked } = caps[k.char] ?? {};
    return { fill: 1, whole: true, pick, picked, name: `${k.char.toUpperCase()}, ${T.fingers[k.finger] ?? ""}` };
  };
  // the map names the thumb on the space bar, but not over the count of a round or what the last one changed
  const thumb = $derived(map && !space?.fill && !space?.news);
  // named once, at the end of the top row
  const unit = $derived(map || born ? "" : Object.values(caps).find((c) => c.show && c.num && c.unit)?.unit);

  let section: HTMLElement | undefined = $state();
  const capOf = (ch: string) => [...(section?.querySelectorAll<HTMLElement>("[data-key]") ?? [])].find((k) => k.dataset.key === ch);
  // the press animation runs on the compositor, so it costs no style recalculation
  function dip(ch: string, delay = 0) {
    capOf(ch)
      ?.querySelector(".face")
      ?.animate([{ translate: "0 0" }, { translate: "0 5px", offset: 0.25 }, { translate: "0 0" }], { duration: 200, delay, easing: EASE });
  }
  // A key moves at most once a second, however fast it is pressed: its side and the tray behind it differ in brightness,
  // and an area must not flicker (photosensitive users)
  const DIP_MS = 1000;
  const dipped = new Map<string, number>();
  const inert = () => !!section?.closest("[inert]");
  function press(e: KeyboardEvent) {
    if (inert() || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    const ch = letterOf(e).toLowerCase();
    // the shortest way to a key without a mouse; the same key again ends it
    if (explained && ch.length === 1 && ch !== " ") aim = aim === ch ? "" : ch;
    if (reduced() || e.timeStamp - (dipped.get(ch) ?? Number.NEGATIVE_INFINITY) < DIP_MS) return;
    dipped.set(ch, e.timeStamp);
    dip(ch);
  }

  // before the page's own Enter: a key pressed on the keyboard is not focused, so its button does not get this one
  function enter(e: KeyboardEvent) {
    over = ""; // who types looks at the key to press, not at the one a pointer was left on
    const pick = explained && e.key === "Enter" && !e.repeat && document.activeElement === document.body && caps[aimed]?.pick;
    if (!pick || inert()) return;
    e.preventDefault();
    pick();
  }

  // --- the key pointed at ---
  const REST = 120; // ms on a key before it counts, so a pointer on its way over the board changes nothing
  let under = ""; // the key under the pointer
  let resting = 0;
  // where the pointer was: the browser also sends moves when only the page under it has changed. The hands follow it on
  // every screen, `aim` only from the moment a screen explains the keys
  let was = "";
  let at = "";
  function rest(key: string) {
    clearTimeout(resting);
    under = key;
    resting = window.setTimeout(() => {
      resting = 0;
      aim = key;
    }, REST);
  }
  function hover(e: PointerEvent) {
    if (!(e.target instanceof Element)) return;
    const here = `${e.clientX} ${e.clientY}`;
    const key = e.target.closest<HTMLElement>("[data-key]:not(.blank)")?.dataset.key;
    // between two keys the last one stays
    const between = key === undefined && !e.target.closest(".plate");
    if (here !== was && !between) over = key ?? "";
    was = here;
    if (!explained || here === at) return;
    at = here;
    if (between) return;
    const now = key ?? "";
    if (now !== under || (now !== aim && !resting)) rest(now);
  }
  function left(e: PointerEvent) {
    over = was = "";
    if (explained && e.pointerType !== "touch") rest("");
  }
  $effect(() => () => clearTimeout(resting));

  // --- focus: one tab stop, moved by the arrow keys ---
  let stop = $state("");
  let walked = $state(false);
  const canFocus = (ch: string) => (ch === " " ? !!(space?.tip || space?.pick) : !!(caps[ch]?.pick || (explained ? caps[ch]?.name : caps[ch]?.tip)));
  const tabStop = $derived(
    canFocus(stop) ? stop : ((keys.find((k) => caps[k.char]?.work) ?? keys.find((k) => canFocus(k.char)))?.char ?? ""),
  );
  const STEPS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function walk(e: KeyboardEvent) {
    const step = STEPS[e.key];
    const from = keys.find((k) => k.char === (e.target instanceof HTMLElement ? e.target.dataset.key : undefined));
    if (!step || !from || e.altKey || e.ctrlKey || e.metaKey) return;
    const [dx, dy] = step;
    const mid = from.x + from.w / 2;
    const off = (k: (typeof keys)[number]) => Math.abs(k.x + k.w / 2 - mid);
    const rows = (k: (typeof keys)[number]) => (k.y - from.y) * dy;
    const to = keys
      .filter((k) => canFocus(k.char) && (dy ? rows(k) > 0 : k.y === from.y && (k.x - from.x) * dx > 0))
      .sort((a, b) => rows(a) - rows(b) || off(a) - off(b))[0];
    e.preventDefault();
    if (to) capOf(to.char)?.focus();
  }
  function focused(e: FocusEvent) {
    if (!(e.target instanceof HTMLElement)) return;
    // a class, not :has(:focus-visible), which would be checked again on every key press
    walked = e.target.matches(":focus-visible");
    if (e.target.dataset.key) stop = e.target.dataset.key;
    if (walked) over = e.target.dataset.key ?? "";
    if (explained && walked) aim = e.target.dataset.key ?? "";
  }
  function blurred() {
    if (explained && walked) aim = "";
    if (walked) over = "";
    walked = false;
  }

  // --- a letter unlocks ---
  const middle = (ch: string) => {
    const k = keys.find((c) => c.char === ch);
    return k && { x: k.x + k.w / 2 + 12, y: k.y + 24, color: k.color };
  };
  const reach = $derived.by(() => {
    if (!born) return null;
    const [from, to] = [middle(homeKey(layout.rows, born)), middle(born)];
    if (!to || !from) return null;
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    return { from, dx, dy, color: to.color, length: Math.hypot(dx, dy), turn: Math.atan2(dy, dx) };
  });
  let hand: HTMLElement | undefined = $state();
  let trail: HTMLElement | undefined = $state();
  const COMES = 620; // ms until the key has grown and the fingertip starts
  const TRIP = 1500; // ms to the key, a press, and back
  $effect(() => {
    const r = reach;
    const key = born;
    if (!r || !key || !hand || !trail || reduced()) return;
    const there = `${r.dx}px ${r.dy}px`;
    const opts = { duration: TRIP * 2, delay: COMES, easing: "linear", fill: "both" } as const;
    // there, a press, back, a pause, and there again to stay
    const at = [0, 0.14, 0.26, 0.42, 0.56, 0.72, 1];
    const go = (home: string, away: string) =>
      [home, away, away, home, home, away, away].map((translate, i) => ({ translate, offset: at[i], easing: EASE }));
    const runs = [hand.animate(go("0 0", there), opts), trail.animate(go("-100% 0", "0 0"), opts)];
    void tick().then(() => {
      dip(key, COMES + TRIP * 2 * 0.1);
      dip(key, COMES + TRIP * 2 * 0.68);
    });
    return () => {
      for (const a of runs) a.cancel();
    };
  });
</script>

<svelte:window onkeydown={press} onkeydowncapture={enter} />

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (the keys inside take the focus; the handlers only move it) -->
<section bind:this={section} aria-label={T.page.keyboard} class="board" class:wave={wave && playing} class:playing class:counted class:walked class:typing={app.calm} style:width="{WIDTH}px" style:height="{HEIGHT}px" onkeydown={walk} onfocusin={focused} onfocusout={blurred} onpointermove={hover} onpointerleave={left}>
  <!-- the corner's key first: the focus goes over the board as the eyes do, from its top left -->
  {#each wells as w (`${w.x} ${w.y}`)}
    {#if w.of !== "corner" || !corner}<span class="well" style:left="{w.x}px" style:top="{w.y}px" style:width="{w.w}px" style:height="{w.h}px">{#if w.of === "unit"}{unit}{/if}</span>{/if}
    {#if w.of === "corner" && corner}<div class="at plate corner" style:left="{w.x}px" style:top="{w.y}px" style:width="{w.w}px" style:height="{w.h}px">{@render corner()}</div>{/if}
  {/each}
  {#each keys as k (k.char)}
    {@const blank = k.char === " "}
    {@const alive = k.char === born}
    {@const state = alive ? { fill: 1 } : blank ? { ...space, fill: thumb ? undefined : space?.fill, sign: thumb ? undefined : space?.sign, label: undefined, tip: explained ? undefined : space?.tip, slips: caps[" "]?.slips, name: spaceName(space) } : plate(k.char) ? { blank: true } : map ? inColour(k) : caps[k.char]}
    {@const now = alive || (k.char === next && next !== "" && !born)}
    <div
      class="at sharp-layer"
      class:alive
      class:aside={!now && (only ? !only.includes(k.char) : born)}
      class:aimed={k.char === aimed}
      style:left="{k.x}px"
      style:top="{k.y}px"
      style:width="{k.w}px"
      style:height="{k.h}px"
      style:--col={k.col}
      style:--c={k.color}
    >
      <Cap
        key={k.char}
        label={blank ? (thumb ? (T.fingers[k.finger] ?? "") : (space?.label ?? "")) : k.char}
        {state}
        color={blank ? undefined : k.color}
        turns={k.turns}
        {now}
        bump={k.home}
        pulse={pulse && k.home}
        across={blank}
        tabindex={!canFocus(k.char) ? null : k.char === tabStop ? 0 : -1}
      />
      <!-- the marks of the letter pointed at, which its own key's name tells: beside this key, not in its name -->
      {#if state?.pair}<span class="chip pair appear" class:next={state.pair.next} aria-hidden="true">{state.slips ? state.pair.text.replace(/ \d+$/, "") : state.pair.text}</span>{/if}
      {#if state?.slips}<span class="chip slips appear" aria-hidden="true">{state.slips}×</span>{/if}
    </div>
  {/each}
  {#each wells as w (`${w.x} ${w.y}`)}
    {#if w.of === "left" || w.of === "right"}
      {@const sign = { right: w.of === "right", points, lit: finger, all: map }}
      <div class="at plate" style:left="{w.x}px" style:top="{w.y}px" style:width="{w.w}px" style:height="{w.h}px">
        <!-- two hands, one button: the left one is there for the mouse only -->
        {#if turnMap}<button type="button" class="hands ctl" aria-label={T.keyboard.fingers} aria-pressed={mapped} aria-hidden={w.of === "left" || undefined} tabindex={w.of === "left" ? -1 : 0} use:tip={T.keyboard.fingers} onclick={once(turnMap)}><Hand {...sign} /></button>
        {:else}<span class="hands"><Hand {...sign} /></span>{/if}
      </div>
    {/if}
  {/each}
  {#if reach && reach.length}
    <!-- the fingertip, and the path from its home key to the new one -->
    <span class="path" aria-hidden="true" out:fade={{ duration: ms(120) }} style:left="{reach.from.x}px" style:top="{reach.from.y}px" style:width="{reach.length + 30}px" style:rotate="{reach.turn}rad"
      ><i bind:this={trail} style:background={reach.color}></i></span
    >
    <span class="hand" bind:this={hand} aria-hidden="true" out:fade={{ duration: ms(120) }} style:left="{reach.from.x}px" style:top="{reach.from.y}px" style:translate="{reach.dx}px {reach.dy}px"></span>
  {/if}
</section>

<style>
  .board {
    position: relative;
    flex: none;
    border-radius: 24px;
    background: var(--tray);
    box-shadow: var(--board-shadow);
  }
  .well {
    position: absolute;
    display: grid;
    place-items: center;
    border-radius: var(--round);
    background: var(--well);
    color: var(--sub);
    font: 500 14px/1 var(--font-mono);
  }
  .at {
    position: absolute;
  }
  /* on the key's upper half, clear of its letter and number */
  .at > .chip {
    position: absolute;
    z-index: 2;
    top: 5px;
    right: 5px;
    pointer-events: none;
  }
  .at > .slips {
    right: auto;
    left: 5px;
  }
  /* a key that steps back behind the one the screen is about: its line fades, its letter and number stay readable */
  .aside :global(.rail) {
    opacity: 0.35;
  }
  .aside :global(.open) {
    color: var(--key-dim);
  }
  .hands {
    display: grid;
    width: 100%;
    height: 100%;
    place-items: center;
    border-radius: var(--round);
  }
  /* the key explained above the board: an empty key would look the same as the dimmed ones */
  .aimed > :global(.cap:not(:focus-visible)) {
    outline: 2px solid var(--ink);
    outline-offset: 2px;
  }
  /* while the user types, the key that was to press is up at once, as the next one is down */
  .typing :global(.pick:not(:hover) > .face) {
    transition: none;
  }
  .aimed > :global(.pick:hover:not(:active) > .face) {
    translate: 0 0; /* it does not rise into its outline */
  }
  @media (forced-colors: active) {
    .aside :global(.cap:not(.across) :is(.legend, .num)) {
      color: GrayText;
    }
  }
  /* a key shows its number while it is pointed at or focused */
  .at:hover :global(.num),
  .walked .at:focus-within :global(.num) {
    opacity: 1;
  }
  /* the new key: it grows and comes back to the size of the others, or its ring would touch the keys beside it */
  .alive {
    z-index: 2;
    animation: alive 900ms var(--ease) backwards;
  }
  @keyframes alive {
    0% {
      scale: 0.9;
    }
    45% {
      scale: 1.42;
    }
  }
  /* it clips the trail, which slides out of its start, so both ends are round at any length */
  .path {
    position: absolute;
    z-index: 1;
    height: 30px;
    margin: -15px 0 0 -15px;
    border-radius: 15px;
    transform-origin: 15px 50%;
    overflow: hidden;
  }
  .path i {
    position: absolute;
    inset: 0;
    border-radius: 15px;
    opacity: 0.55;
  }
  .hand {
    position: absolute;
    z-index: 4;
    width: 24px;
    height: 24px;
    margin: -12px 0 0 -12px;
    border-radius: 50%;
    background: var(--tip);
  }
  /* a light over the keys well on their way, column by column. Half the light: whole, their letters would vanish in it */
  .wave :global(.along > .face::before) {
    animation: run 1000ms var(--ease) calc(200ms + var(--col) * 60ms) backwards;
  }
  @keyframes run {
    0% {
      opacity: 0;
    }
    25% {
      opacity: 0.5;
    }
  }
  @media (pointer: coarse) and (max-width: 767px) {
    /* too small to read on a phone's board */
    .counted :global(.cap.across .legend),
    .counted > .corner > :global(*) {
      display: none;
    }
    .counted > .corner {
      border-radius: var(--round);
      background: var(--well);
    }
  }
</style>
