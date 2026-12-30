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
  /** The place of the key that hides the keyboard, at the right end of the bottom row: from the drawing's right edge and
   * from its top. Board.svelte puts the key there, so that it can stay when the keyboard is gone. */
  export const HIDE = { right: PAD, y: PAD + 3 * ROW, w: 1.5 * PITCH - GAP, h: FOOT };
  /** The place of the key that toggles the fingertips in Learn: directly left of HIDE on the bottom row. */
  export const HANDS = { right: PAD + 1.5 * PITCH, y: PAD + 3 * ROW, w: 1.5 * PITCH - GAP, h: FOOT };
</script>

<script lang="ts">
  // Draws the keyboard: the letters in their real stagger and the space bar, on one tray, with a blank plate for every
  // other key of a real keyboard, so that all the rows end at the same edges. Esc takes the plate in the corner.
  // caps says what each key shows (typing/caps.ts). Every open key is tinted in its finger's colour and the next one is
  // whole in it; on a plain board the keys are grey and the next one is in the accent. A pressed key moves down, and the key of a letter that has just opened comes up out of the board. The
  // keys are one tab stop; the arrow keys move between them, and a focused key shows its tip.
  import type { Snippet } from "svelte";
  import type { Layout } from "../core/api-types";
  import { letterOf } from "../core/keys";
  import { EASE, reduced } from "../core/motion";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Cap, { type CapState } from "../ui/Cap.svelte";
  import { type Space, spaceName } from "./boardState.svelte";
  import type { Caps } from "./caps";
  import Fingers from "./Fingers.svelte";

  let {
    layout,
    caps,
    next = "",
    miss = "",
    pulse = false,
    space,
    playing = false,
    only = "",
    plain = false,
    fingers = false,
    corner,
  }: {
    layout: Layout;
    caps: Caps;
    next?: string;
    /** the wrong key pressed last */
    miss?: string;
    /** pulses the bumps on F and J */
    pulse?: boolean;
    space?: Space;
    /** plays the one-time animation of a letter that has just opened */
    playing?: boolean;
    /** the keys that stay bright while the rest are dimmed; "" for all */
    only?: string;
    /** no fingers' colours */
    plain?: boolean;
    /** the fingertips lie on the keys (Fingers.svelte) */
    fingers?: boolean;
    /** the key left of Q */
    corner?: Snippet;
  } = $props();

  const KEEP = [10, 10, 10, 1]; // keys drawn in each row
  const TAB = 1; // the width of the plate in the top left corner (Tab on a real keyboard), in keys: Q stands after it
  // the space bar's place on a real keyboard, in keys, moved by a quarter of one: it is in the middle of the board
  const SPACE = { x: 3, w: 6 };
  const WIDE: Record<string, number> = { "/": 1.25 }; // it ends its row, so it is as wide as the room there
  // the plates of each row: [start, width] in keys. Esc may take the place of the first
  const WELLS: [number, number, "corner"?][][] = [
    [[0, TAB, "corner"], [11, 1]],
    [[0, 1.25], [11.25, 0.75]],
    [[0, 1.75]],
    [[0, 1.5], [1.5, 1.5], [9, 1.5], [10.5, 1.5]],
  ];
  const wells = WELLS.flatMap((row, r) => row.map(([x, w, of]) => ({ of, x: PAD + x * PITCH, y: PAD + r * ROW, w: w * PITCH - GAP, h: r === 3 ? FOOT : TALL })));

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
          color: plain ? "var(--key-plain)" : (layout.fingers[k.finger]?.color ?? ""),
          x: PAD + at * PITCH,
          y: PAD + r * ROW,
          w: wide * PITCH - GAP,
          h: k.char === " " ? FOOT : TALL,
        };
      });
    }),
  );
  // no text has a sign in it, so its key is blank
  const sign = (ch: string) => !/^[a-z ]$/.test(ch);

  let section: HTMLElement | undefined = $state();
  const capOf = (ch: string) => [...(section?.querySelectorAll<HTMLElement>("[data-key]") ?? [])].find((k) => k.dataset.key === ch);
  // the press animation runs on the compositor, so it costs no style recalculation
  function dip(ch: string) {
    capOf(ch)
      ?.querySelector(".face")
      ?.animate([{ translate: "0 0" }, { translate: "0 5px", offset: 0.25 }, { translate: "0 0" }], { duration: 200, easing: EASE });
  }
  // A key moves at most once a second, however fast it is pressed: its side and the tray behind it differ in brightness,
  // and an area must not flicker (photosensitive users)
  const DIP_MS = 1000;
  const dipped = new Map<string, number>();
  const inert = () => !!section?.closest("[inert]");
  function press(e: KeyboardEvent) {
    if (inert() || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    const ch = letterOf(e).toLowerCase();
    if (reduced() || e.timeStamp - (dipped.get(ch) ?? Number.NEGATIVE_INFINITY) < DIP_MS) return;
    dipped.set(ch, e.timeStamp);
    dip(ch);
  }

  // --- focus: one tab stop, moved by the arrow keys ---
  let stop = $state("");
  const canFocus = (ch: string) => (ch === " " ? !!(space?.tip || space?.pick) : !!(caps[ch]?.pick || caps[ch]?.tip));
  const tabStop = $derived(
    canFocus(stop) ? stop : (keys.find((k) => canFocus(k.char))?.char ?? ""),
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
    if (e.target.dataset.key) stop = e.target.dataset.key;
  }
</script>

<svelte:window onkeydown={press} />

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (the keys inside take the focus; the handlers only move it) -->
<section bind:this={section} aria-label={T.page.keyboard} class={["board", { plain, playing, typing: app.calm }]} style:width="{WIDTH}px" style:height="{HEIGHT}px" onkeydown={walk} onfocusin={focused}>
  <!-- the corner's key first: the focus goes over the board as the eyes do, from its top left -->
  {#each wells as w (`${w.x} ${w.y}`)}
    {#if w.of !== "corner" || !corner}<span class="well" style:left="{w.x}px" style:top="{w.y}px" style:width="{w.w}px" style:height="{w.h}px"></span>{/if}
    {#if w.of === "corner" && corner}<div class="at plate" style:left="{w.x}px" style:top="{w.y}px" style:width="{w.w}px" style:height="{w.h}px">{@render corner()}</div>{/if}
  {/each}
  {#each keys as k (k.char)}
    {const blank = $derived(k.char === " ")}
    {const state = $derived(blank ? { ...space, label: undefined, name: spaceName(space) } : caps[k.char] ?? (sign(k.char) ? { blank: true } : undefined))}
    {const now = $derived(k.char === next && next !== "")}
    <div
      class={["at sharp-layer", { arrived: state?.arrived, aside: !now && only && !only.includes(k.char) }]}
      style:left="{k.x}px"
      style:top="{k.y}px"
      style:width="{k.w}px"
      style:height="{k.h}px"
      style:--c={k.color}
    >
      <Cap
        key={k.char}
        label={blank ? (space?.label ?? "") : k.char}
        {state}
        color={blank ? undefined : k.color}
        {now}
        miss={k.char === miss && !now}
        bump={k.home}
        pulse={pulse && k.home}
        across={blank}
        tabindex={!canFocus(k.char) ? null : k.char === tabStop ? 0 : -1}
      />
    </div>
  {/each}
  {#if fingers}<Fingers {layout} {keys} {next} />{/if}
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
  }
  .at {
    position: absolute;
  }
  .plain {
    --open-side: var(--key-side);
    --open-ink: var(--key-on);
    --open-top: var(--key);
  }
  /* no finger has a colour here, so the key to press is whole in the accent */
  .board.plain :global(.cap.open.now) {
    --lit-face: var(--accent);
    --lit-side: var(--accent-side);
    --on-key: var(--on-accent);
  }
  /* a key that steps back behind the one the screen is about: it goes grey, its letter stays readable */
  .aside {
    --open-side: var(--key-side);
    --open-ink: var(--key-dim);
    --open-top: var(--key);
  }
  /* while the user types, the key that was to press is up at once, as the next one is down */
  .typing :global(.pick:not(:hover) > .face) {
    transition: none;
  }
  @media (forced-colors: active) {
    .aside :global(.cap:not(.across) .legend) {
      color: GrayText;
    }
  }
  /* a letter that has just opened: its key comes up out of the board, once. It grows and comes back to the size of the
     others, so it covers no key beside it for longer than a moment */
  .playing .arrived {
    z-index: 2;
    animation: arrived 900ms var(--ease) backwards;
  }
  @keyframes arrived {
    0% {
      scale: 0.86;
    }
    40% {
      scale: 1.34;
    }
  }
</style>
