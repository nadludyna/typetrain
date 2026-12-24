<script module lang="ts">
  // sizes in px: the tray holds KEYS keys with their gaps
  const KEYS = 11.5;
  const GAP = 8;
  const PAD = 14;
  const ROW = 78;
  const TALL = ROW - GAP;
  const FOOT = 54; // height of the space bar's row
  /** The size of the drawing. main.ts gives it to the styles too, as --board-w and --board-h. */
  export const WIDTH = 955;
  export const HEIGHT = 2 * PAD + 3 * ROW + FOOT;
  /** The plates that carry a control of the page. */
  type Plate = "corner" | "theme" | "lang" | "guide" | "hand";
</script>

<script lang="ts">
  // Draws the keyboard: the letters in their real stagger and the space bar, on one tray, with plates where a real
  // keyboard has other keys: blank, or with a control of the page (plates). caps says what each key shows
  // (typing/caps.ts). The next key is lit, a pressed key moves down. `born` plays the animation of a letter that has just
  // unlocked. The keys are one tab stop; the arrow keys move between them, and a focused key shows its tip. A screen that
  // explains the keys itself gets the key pointed at, focused or pressed in `aim` instead, and there are no tips; Enter
  // then does what a click on it does.
  import { type Snippet, tick } from "svelte";
  import { fade } from "svelte/transition";
  import type { Layout } from "../core/api-types";
  import { fingerName, homeKey, letterOf, tone } from "../core/keys";
  import { EASE, ms, reduced } from "../core/motion";
  import { T } from "../core/texts.svelte";
  import Cap, { type CapState } from "../ui/Cap.svelte";
  import { toasts } from "../ui/messages.svelte";
  import { type Space, spaceName } from "./boardState.svelte";
  import type { Caps } from "./caps";

  let {
    layout,
    caps,
    next = "",
    pulse = false,
    map = false,
    named = false,
    space,
    born = "",
    wave = false,
    playing = false,
    counted = false,
    only = "",
    explained = false,
    aim = $bindable(""),
    aimed = "",
    plates = {},
  }: {
    layout: Layout;
    caps: Caps;
    next?: string;
    /** pulses the bumps on F and J */
    pulse?: boolean;
    /** colours every key by its finger and names the fingers above their columns */
    map?: boolean;
    /** names the fingers of the open keys above their columns */
    named?: boolean;
    space?: Space;
    /** a letter that has just unlocked */
    born?: string;
    /** runs a light over the filled keys while `playing` */
    wave?: boolean;
    /** plays the one-time animations: filled keys, their changes, the wave */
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
    /** what stands on the plates beside the letters and the space bar; the others are blank */
    plates?: Partial<Record<Plate, Snippet>>;
  } = $props();

  const PITCH = (WIDTH - 2 * PAD + GAP) / KEYS;
  const KEEP = [10, 10, 10, 1]; // keys drawn in each row
  const TAB = 0.75; // the width of the corner's key, which is Tab on a real keyboard, in keys: Q stands after it
  // the space bar's place on a real keyboard, in keys: from C to the comma
  const SPACE = { x: TAB + 2.25, w: 6.25 };
  // the plates of each row: [start, width] in keys, and what has its place there: a control of the page, or the unit of
  // the numbers on the keys
  const WELLS: [number, number, (Plate | "unit")?][][] = [
    [[0, TAB, "corner"], [TAB + 10, 0.75, "unit"]],
    [[0, 1], [TAB + 10.25, 0.5]],
    [[0, 1.5]],
    [[0, 1.5, "theme"], [1.5, 1.5, "lang"], [9.25, 1.25, "guide"], [10.5, 1, "hand"]],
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
  // the finger map: every key is full and its name says the finger. A click still picks the letter, and the ring shows it
  const mapped = (k: { char: string; finger: string }): CapState => {
    const { pick, picked, work } = caps[k.char] ?? {};
    return { fill: 1, pick, picked, work, name: `${k.char.toUpperCase()}, ${T.fingers[k.finger] ?? ""}` };
  };
  // the map names the thumb on the space bar, but not over the count of a round or what the last one changed
  const thumb = $derived(map && !space?.fill && !space?.news);
  const used = $derived(new Set(named ? keys.filter((k) => caps[k.char]).map((k) => k.finger) : []));
  // the finger names above the top row: all of them with the map, those of the open keys with `named`; an index finger
  // covers two columns. A message has their place while it is there, but in Basics, where it stands above them
  // (ui/Toasts.svelte)
  const nameless = $derived(!named && toasts.length > 0);
  const names = $derived.by(() => {
    const out: { finger: string; x: number; w: number; tone: string }[] = [];
    for (const k of keys.slice(0, KEEP[0])) {
      const last = out.at(-1);
      if (last?.finger === k.finger) last.w = k.x + k.w - last.x;
      else out.push({ finger: k.finger, x: k.x, w: k.w, tone: tone(layout.fingers[k.finger]) });
    }
    return out;
  });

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
    const here = `${e.clientX} ${e.clientY}`;
    if (!explained || here === at || !(e.target instanceof Element)) return;
    at = here;
    const key = e.target.closest<HTMLElement>("[data-key]")?.dataset.key;
    // between two keys the last one stays
    if (key === undefined && !e.target.closest(".plate")) return;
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
  const COMES = 620; // ms until the key is filled and the fingertip starts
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
<section bind:this={section} aria-label={T.page.keyboard} class="board" class:map class:wave={wave && playing} class:playing class:counted class:walked style:width="{WIDTH}px" style:height="{HEIGHT}px" onkeydown={walk} onfocusin={focused} onfocusout={blurred} onpointermove={hover} onpointerleave={left}>
  <!-- the corner's key first: the focus goes over the board as the eyes do, from its top left -->
  {#each wells as w (`${w.x} ${w.y}`)}
    {#if !w.of || w.of === "unit" || !plates[w.of]}<span class="well" style:left="{w.x}px" style:top="{w.y}px" style:width="{w.w}px" style:height="{w.h}px">{#if w.of === "unit"}{unit}{/if}</span>{/if}
    {#if w.of === "corner"}{@render plate(w)}{/if}
  {/each}
  {#each keys as k (k.char)}
    {@const blank = k.char === " "}
    {@const alive = k.char === born}
    {@const state = alive ? { fill: 1 } : blank ? { ...space, fill: thumb ? undefined : space?.fill, sign: thumb ? undefined : space?.sign, label: undefined, tip: explained ? undefined : space?.tip, slips: caps[" "]?.slips, name: spaceName(space) } : map ? mapped(k) : caps[k.char]}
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
  {#if map || named}
    {#each names as n (n.finger)}<span class="name tick" class:named={!map} class:off={nameless || (!map && !used.has(n.finger))} style:left="{n.x}px" style:width="{n.w}px" style:color={n.tone}>{fingerName(n.finger)}</span>{/each}
  {/if}
  {#each wells as w (`${w.x} ${w.y}`)}{#if w.of !== "corner"}{@render plate(w)}{/if}{/each}
  {#if reach && reach.length}
    <!-- the fingertip, and the path from its home key to the new one -->
    <span class="path" aria-hidden="true" out:fade={{ duration: ms(120) }} style:left="{reach.from.x}px" style:top="{reach.from.y}px" style:width="{reach.length + 30}px" style:rotate="{reach.turn}rad"
      ><i bind:this={trail} style:background={reach.color}></i></span
    >
    <span class="hand" bind:this={hand} aria-hidden="true" out:fade={{ duration: ms(120) }} style:left="{reach.from.x}px" style:top="{reach.from.y}px" style:translate="{reach.dx}px {reach.dy}px"></span>
  {/if}
</section>

{#snippet plate({ of, x, y, w, h }: (typeof wells)[number])}
  {@const control = of && of !== "unit" && plates[of]}
  {#if control}<div class="at plate" class:corner={of === "corner"} style:left="{x}px" style:top="{y}px" style:width="{w}px" style:height="{h}px">{@render control()}</div>{/if}
{/snippet}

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
    transition: scale 180ms var(--ease); /* the new letter's key goes back to the size of the others */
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
  /* a key that steps back behind the one the screen is about: its colour fades, its letter and number stay readable */
  .aside :global(.pour) {
    opacity: 0.3;
  }
  .aside :global(.open) {
    --side: color-mix(in srgb, var(--open-side) 30%, var(--key-side));
    color: var(--key-dim);
  }
  /* the finger map: every key whole in its finger's colour */
  .map :global(.cap:not(.across)) {
    --poured: oklch(from var(--c) calc(l * 0.94) calc(c * 0.97) h);
    --open-side: oklch(from var(--c) 0.5 calc(c * 0.8) h);
    color: var(--on-key);
  }
  /* a letter turns dark only once the colour has risen to it */
  .map :global(.cap:not(.across, .now) .legend) {
    animation: hold 100ms step-end;
  }
  @keyframes hold {
    from,
    to {
      color: var(--key-on);
    }
  }
  /* the key explained above the board: an empty key would look the same as the dimmed ones */
  .aimed > :global(.cap:not(:focus-visible)) {
    outline: 2px solid var(--ink);
    outline-offset: 2px;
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
  .name {
    position: absolute;
    top: -24px;
    display: flex;
    justify-content: center;
    font-size: 14px;
    font-weight: 600;
    line-height: 20px;
    white-space: nowrap;
    transition:
      opacity 180ms var(--ease),
      visibility 180ms;
  }
  .name.off {
    opacity: 0;
    visibility: hidden;
  }
  /* the new key: it grows, fills from below and stays a little larger than the others: with its ring it still
     fits between them */
  .alive {
    z-index: 2;
    scale: 1.08;
    transition: none;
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
  .alive :global(.pour) {
    animation: pour 560ms var(--ease) 120ms backwards;
  }
  @keyframes pour {
    from {
      translate: 0 100%;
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
  /* a light over the filled keys, column by column. Half the light: whole, their letters would vanish in it */
  .wave :global(.poured > .face::before) {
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
    /* too small to read on a phone's board; the map, which the user opens, keeps them */
    .named {
      display: none;
    }
    .counted :global(.cap.across .legend),
    .counted > .corner {
      display: none;
    }
  }
</style>
