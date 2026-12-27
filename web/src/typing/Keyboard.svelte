<script module lang="ts">
  // sizes in px: the tray holds KEYS keys with their gaps. A quarter of PITCH, by which the rows are set off, is a whole
  // number, so every key is as wide as the next one and all the gaps are alike
  const KEYS = 12;
  export const PITCH = 80;
  const GAP = 8;
  const PAD = 14;
  const ROW = 74;
  const TALL = ROW - GAP;
  const FOOT = 54; // height of the space bar's row
  /** The size of the drawing. main.ts gives it to the styles too, as --board-w and --board-h. */
  export const WIDTH = 2 * PAD + KEYS * PITCH - GAP;
  export const HEIGHT = 2 * PAD + 3 * ROW + FOOT;
</script>

<script lang="ts">
  // Draws the keyboard: the letters in their real stagger and the space bar, on one tray, with a quiet blank plate for
  // every other key of a real keyboard, so that all the rows end at the same edges. Esc takes the plate in the corner.
  // caps says what each key shows (typing/caps.ts). The next key is lit, in its finger's colour, and is the only one in
  // colour; `fingers` gives every key its finger's (Basics). A pressed key moves down. `born` plays the animation of a letter that has just unlocked. The keys are one tab stop; the arrow keys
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
  import { type Space, spaceName } from "./boardState.svelte";
  import type { Caps } from "./caps";

  let {
    layout,
    caps,
    next = "",
    pulse = false,
    fingers = false,
    space,
    born = "",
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
    /** every key has its finger's colour on its side */
    fingers?: boolean;
    space?: Space;
    /** a letter that has just unlocked */
    born?: string;
    /** plays the one-time animations: keys that arrived, their changes */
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
  const TAB = 1; // the width of the plate in the top left corner (Tab on a real keyboard), in keys: Q stands after it
  // the space bar's place on a real keyboard, in keys, moved by a quarter of one: it is in the middle of the board
  const SPACE = { x: 3, w: 6 };
  // the signs that end a row are as wide as the room there
  const WIDE: Record<string, number> = { ";": 1.75, "/": 1.25 };
  // the plates of each row: [start, width] in keys, and what may take their place: Esc, or the signs with something on them
  const WELLS: [number, number, ("corner" | "signs")?][][] = [
    [[0, TAB, "corner"], [11, 1]],
    [[0, 1.25], [10.25, 1.75, "signs"]],
    [[0, 1.75], [8.75, 3.25, "signs"]],
    [[0, 1.5], [1.5, 1.5], [9, 1.5], [10.5, 1.5]],
  ];
  const wells = WELLS.flatMap((row, r) => row.map(([x, w, of]) => ({ of, r, x: PAD + x * PITCH, y: PAD + r * ROW, w: w * PITCH - GAP, h: r === 3 ? FOOT : TALL })));

  const keys = $derived(
    layout.rows.flatMap((row, r) => {
      let x = TAB + (layout.offsets[r] ?? 0);
      return row.slice(0, KEEP[r]).map((k) => {
        const [at, wide] = k.char === " " ? [SPACE.x, SPACE.w] : [x, WIDE[k.char] ?? 1];
        x += 1;
        return {
          char: k.char,
          r,
          home: !!k.home,
          color: layout.fingers[k.finger]?.color ?? "",
          x: PAD + at * PITCH,
          y: PAD + r * ROW,
          w: wide * PITCH - GAP,
          h: k.char === " " ? FOOT : TALL,
          col: at,
          // the board turns over as a wave, from the space bar up and out
          turns: (2 - r) * 25 + Math.abs(at + wide / 2 - SPACE.x - SPACE.w / 2) * 8,
        };
      });
    }),
  );
  // no text has a sign in it, so the signs of a row are one blank plate until a screen has something to show on one of
  // them: a setting, how often it was hit by mistake
  const sign = (ch: string) => !/^[a-z ]$/.test(ch);
  const signed = $derived(new Set(keys.filter((k) => sign(k.char) && caps[k.char]).map((k) => k.r)));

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
    const pick = explained && e.key === "Enter" && !e.repeat && document.activeElement === document.body && caps[aimed]?.pick;
    if (!pick || inert()) return;
    e.preventDefault();
    pick();
  }

  // --- the key pointed at ---
  const REST = 120; // ms on a key before it counts, so a pointer on its way over the board changes nothing
  let under = ""; // the key under the pointer
  let resting = 0;
  let at = ""; // where the pointer was: the browser also sends moves when only the page under it has changed
  function rest(key: string) {
    clearTimeout(resting);
    under = key;
    resting = window.setTimeout(() => {
      resting = 0;
      aim = key;
    }, REST);
  }
  function hover(e: PointerEvent) {
    if (!explained || !(e.target instanceof Element)) return;
    const here = `${e.clientX} ${e.clientY}`;
    const key = e.target.closest<HTMLElement>("[data-key]:not(.blank)")?.dataset.key;
    // between two keys the last one stays
    const between = key === undefined && !e.target.closest(".plate");
    if (here === at) return;
    at = here;
    if (between) return;
    const now = key ?? "";
    if (now !== under || (now !== aim && !resting)) rest(now);
  }
  function left(e: PointerEvent) {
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
    if (explained && walked) aim = e.target.dataset.key ?? "";
  }
  function blurred() {
    if (explained && walked) aim = "";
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
<section bind:this={section} aria-label={T.page.keyboard} class="board" class:fingers class:playing class:counted class:walked class:typing={app.calm} style:width="{WIDTH}px" style:height="{HEIGHT}px" onkeydown={walk} onfocusin={focused} onfocusout={blurred} onpointermove={hover} onpointerleave={left}>
  <!-- the corner's key first: the focus goes over the board as the eyes do, from its top left -->
  {#each wells as w (`${w.x} ${w.y}`)}
    {#if w.of !== "corner" || !corner}<span class="well" class:gone={w.of === "signs" && signed.has(w.r)} class:top={w.y === PAD} style:left="{w.x}px" style:top="{w.y}px" style:width="{w.w}px" style:height="{w.h}px"></span>{/if}
    {#if w.of === "corner" && corner}<div class="at plate corner top" style:left="{w.x}px" style:top="{w.y}px" style:width="{w.w}px" style:height="{w.h}px">{@render corner()}</div>{/if}
  {/each}
  {#each keys as k (k.char)}
    {@const blank = k.char === " "}
    {@const alive = k.char === born}
    {@const state = alive ? { fill: 1 } : blank ? { ...space, label: undefined, tip: explained ? undefined : space?.tip, slips: caps[" "]?.slips, name: spaceName(space) } : caps[k.char] ?? (sign(k.char) ? { blank: true } : undefined)}
    {@const now = alive || (k.char === next && next !== "" && !born)}
    <div
      class="at sharp-layer"
      class:top={k.y === PAD}
      class:alive
      class:off={sign(k.char) && !signed.has(k.r)}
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
        label={blank ? (space?.label ?? "") : k.char}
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
      {#if state?.pair}<span class="chip pair appear" class:next={state.pair.next} aria-hidden="true">{state.pair.text}</span>{/if}
      {#if state?.slips}<span class="chip slips appear" aria-hidden="true">{state.slips}×</span>{/if}
    </div>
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
    border-radius: var(--round);
    background: var(--well);
    transition: opacity 180ms var(--ease);
  }
  .well.gone {
    opacity: 0;
  }
  .at {
    position: absolute;
  }
  /* the signs' one plate is there instead */
  .off > :global(.blank) {
    background: none;
  }
  /* in the key's right corners, clear of its letter and number */
  .at > .chip {
    position: absolute;
    z-index: 2;
    top: 5px;
    right: 5px;
    pointer-events: none;
  }
  /* a pair with its time takes the place of the key's own number */
  .at > .pair {
    top: auto;
    right: auto;
    bottom: 9px;
    left: 7px;
  }
  .at:has(> .pair) :global(.num) {
    visibility: hidden;
  }
  /* a key that steps back behind the one the screen is about: its line fades, its letter and number stay readable */
  .aside :global(.rail) {
    opacity: 0.35;
  }
  .aside :global(.open) {
    color: var(--key-dim);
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
  /* the numbers are for reading between the rounds: while the user types only the letter in progress keeps its own, and a
     key pointed at or focused */
  .typing :global(.cap:not(.work) .num) {
    opacity: 0;
  }
  .at:hover :global(.num),
  .walked .at:focus-within :global(.num) {
    opacity: 1;
  }
  /* the new key: it grows and comes back to the size of the others, so it touches no key beside it */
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
