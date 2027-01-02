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
  // Draws the keyboard: the letters in their real stagger and the space bar, on one tray, with a blank plate for every
  // other key of a real keyboard, so that all the rows end at the same edges.
  // Every letter is tinted in its finger's colour and the next one is whole in it. A pressed key moves down.
  import type { Layout } from "../core/api-types";
  import { homeKey, letterOf } from "../core/keys";
  import { EASE, reduced } from "../core/motion";
  import { T } from "../core/texts";
  import Cap from "../ui/Cap.svelte";
  import Fingers from "./Fingers.svelte";

  let {
    layout,
    unnamed = "",
    next = "",
    to = next,
    pulse,
    fills,
  }: {
    layout: Layout;
    /** the letters whose keys do not show them */
    unnamed?: string;
    /** the key that is lit */
    next?: string;
    /** the key the finger goes to: at once, also where the light waits for its turn (paced) */
    to?: string;
    /** the bumps on F and J, where the fingers look for them: whether they pulse; without it there are none */
    pulse?: boolean;
    /** how much of each letter's key has its colour, 0 to 1; without it all of every key */
    fills?: Readonly<Record<string, number>>;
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
          color: layout.fingers[k.finger]?.color ?? "",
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
  // but for the home key of the right little finger: the finger rests on a key, as the others do
  const named = (ch: string) => homeKey(layout.rows, ch) === ch;

  let section: HTMLElement | undefined = $state();
  // the press animation runs on the compositor, so it costs no style recalculation
  function dip(ch: string) {
    section
      ?.querySelector(`[data-key="${CSS.escape(ch)}"] > .face`)
      ?.animate([{ translate: "0 0" }, { translate: "0 5px", offset: 0.25 }, { translate: "0 0" }], { duration: 130, easing: EASE });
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

<section bind:this={section} aria-label={T.page.keyboard} class="board" style:width="{WIDTH}px" style:height="{HEIGHT}px">
  {#each wells as w (`${w.x} ${w.y}`)}
    <span class="well" style:left="{w.x}px" style:top="{w.y}px" style:width="{w.w}px" style:height="{w.h}px"></span>
  {/each}
  {#each keys as k (k.char)}
    {const space = $derived(k.char === " ")}
    {const state = $derived(!sign(k.char) ? { unnamed: unnamed.includes(k.char), fill: space || !fills ? undefined : (fills[k.char] ?? 0) } : named(k.char) ? undefined : { blank: true })}
    {const now = $derived(k.char === next && next !== "")}
    <div
      class={["at sharp-layer", { now }]}
      style:left="{k.x}px"
      style:top="{k.y}px"
      style:width="{k.w}px"
      style:height="{k.h}px"
      style:--c={k.color}
    >
      <Cap
        key={k.char}
        label={space || sign(k.char) ? "" : k.char}
        name={space ? T.name.space : k.char}
        {state}
        color={space ? undefined : k.color}
        {now}
        bump={k.home && pulse !== undefined}
        pulse={pulse && k.home}
        across={space}
      />
    </div>
  {/each}
  <Fingers {layout} {keys} next={to} lit={next} bumps={pulse !== undefined} />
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
  /* its glow is over the keys on both sides */
  .at.now {
    z-index: 1;
  }
</style>
