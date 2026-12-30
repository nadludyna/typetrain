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
  // other key of a real keyboard, so that all the rows end at the same edges.
  // caps says what each key shows (typing/caps.ts). Every open key is tinted in its finger's colour and the next one is
  // whole in it; on a plain board the keys are grey and the next one is in the accent. A pressed key moves down, and the key of a letter that has just opened comes up out of the board.
  import type { Layout } from "../core/api-types";
  import { homeKey, letterOf } from "../core/keys";
  import { EASE, reduced } from "../core/motion";
  import { T } from "../core/texts.svelte";
  import Cap from "../ui/Cap.svelte";
  import type { Caps } from "./caps";
  import Fingers from "./Fingers.svelte";

  let {
    layout,
    caps,
    next = "",
    pulse = false,
    playing = false,
    plain = false,
    fingers = false,
  }: {
    layout: Layout;
    caps: Caps;
    next?: string;
    /** pulses the bumps on F and J */
    pulse?: boolean;
    /** plays the one-time animation of a letter that has just opened */
    playing?: boolean;
    /** no fingers' colours */
    plain?: boolean;
    /** the fingertips lie on the keys (Fingers.svelte) */
    fingers?: boolean;
  } = $props();

  const KEEP = [10, 10, 10, 1]; // keys drawn in each row
  const TAB = 1; // the width of the plate in the top left corner (Tab on a real keyboard), in keys: Q stands after it
  // the space bar's place on a real keyboard, in keys, moved by a quarter of one: it is in the middle of the board
  const SPACE = { x: 3, w: 6 };
  const WIDE: Record<string, number> = { "/": 1.25 }; // it ends its row, so it is as wide as the room there
  // the plates of each row: [start, width] in keys
  const WELLS: [number, number][][] = [
    [[0, TAB], [11, 1]],
    [[0, 1.25], [11.25, 0.75]],
    [[0, 1.75]],
    [[0, 1.5], [1.5, 1.5], [9, 1.5], [10.5, 1.5]],
  ];
  const wells = WELLS.flatMap((row, r) => row.map(([x, w]) => ({ x: PAD + x * PITCH, y: PAD + r * ROW, w: w * PITCH - GAP, h: r === 3 ? FOOT : TALL })));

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
  // but for the home key of the right little finger, while the fingertips are on the board: the finger rests on a key with a
  // name, as the others do
  const named = (ch: string) => fingers && homeKey(layout.rows, ch) === ch;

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
</script>

<svelte:window onkeydown={press} />

<section bind:this={section} aria-label={T.page.keyboard} class={["board", { plain, playing }]} style:width="{WIDTH}px" style:height="{HEIGHT}px">
  {#each wells as w (`${w.x} ${w.y}`)}
    <span class="well" style:left="{w.x}px" style:top="{w.y}px" style:width="{w.w}px" style:height="{w.h}px"></span>
  {/each}
  {#each keys as k (k.char)}
    {const blank = $derived(k.char === " ")}
    {const state = $derived(blank ? {} : (caps[k.char] ?? (sign(k.char) && !named(k.char) ? { blank: true } : undefined)))}
    {const now = $derived(k.char === next && next !== "")}
    <div
      class={["at sharp-layer", { arrived: state?.arrived }]}
      style:left="{k.x}px"
      style:top="{k.y}px"
      style:width="{k.w}px"
      style:height="{k.h}px"
      style:--c={k.color}
    >
      <Cap
        key={k.char}
        label={blank ? "" : k.char}
        name={blank ? T.name.space : k.char}
        {state}
        color={blank ? undefined : k.color}
        {now}
        bump={k.home}
        pulse={pulse && k.home}
        across={blank}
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
