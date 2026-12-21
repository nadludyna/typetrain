<script lang="ts">
  // The board: the letters where the hands find them, in the true stagger, the space bar under them, on one tray. It is
  // the page's one picture of what you can do: each key as full as its letter is learned (typing/caps.ts says how
  // full). What a real keyboard has round the letters teaches nothing here: blank wells, cut off at the tray's edge. The
  // key to press is lit; a key pressed goes down. When a letter opens (born) the rest of the board steps back, its key
  // comes alive in place, and the finger goes there from home and back.
  import { type Snippet, tick } from "svelte";
  import type { Layout } from "../core/api-types";
  import { fingerName, homeKey, letterOf, tone } from "../core/keys";
  import { EASE, reduced } from "../core/motion";
  import { T } from "../core/texts.svelte";
  import Cap from "../ui/Cap.svelte";
  import type { Caps } from "./caps";

  let {
    layout,
    caps,
    next = "",
    pulse = false,
    map = false,
    space,
    calm = "",
    born = "",
    wave = false,
    corner,
  }: {
    layout: Layout;
    caps: Caps;
    next?: string;
    /** pulse: the bumps on F and J pulse, to be felt for (Basics' first step, before its first key) */
    pulse?: boolean;
    /** map: every key in its finger's colour, open or not, and the fingers named over their columns (Board's hand) */
    map?: boolean;
    /** space: what the space bar counts, a word a press: how far, and in words */
    space?: { fill: number; label: string };
    /** calm: how far the board steps back while a round is typed (Board) */
    calm?: "" | "guide" | "all";
    /** born: a letter that opens now */
    born?: string;
    /** wave: light runs over the open keys once: the speed goal reached, the last letter open */
    wave?: boolean;
    /** corner: the key in the tray's last place (Board's hand) */
    corner?: Snippet;
  } = $props();

  // the tray is the column of the text; on it 10.75 keys and their gaps
  const GAP = 8;
  const PAD = 14;
  const PITCH = (894 - 2 * PAD + GAP) / 10.75;
  const ROW = 78;
  const TALL = ROW - GAP;
  const FOOT = 54; // the space bar's row
  const KEEP = [10, 10, 10, 1]; // the letters' block and the signs that square it off
  const HEIGHT = 2 * PAD + 3 * ROW + FOOT;
  // the space bar of a real board, from under C to under the comma: 6.25 keys, and the middle of the tray
  const SPACE = { x: 2.25, w: 6.25 };
  // the keys either side, up to the tray's edge: where they start and how many keys wide, by row
  const WELLS = [
    [[10, 0.75]],
    [[0, 0.25], [10.25, 0.5]],
    [[0, 0.75]],
    [[0, 1], [1, 1.25], [8.5, 1.25], [9.75, 1]],
  ];
  const wells = WELLS.flatMap((row, r) => row.map(([x = 0, w = 0]) => ({ x: PAD + x * PITCH, y: PAD + r * ROW, w: w * PITCH - GAP, h: r === 3 ? FOOT : TALL })));

  const keys = $derived(
    layout.rows.flatMap((row, r) => {
      let x = layout.offsets[r] ?? 0;
      return row.slice(0, KEEP[r]).map((k) => {
        const [at, wide] = k.char === " " ? [SPACE.x, SPACE.w] : [x, k.width ?? 1];
        x += k.width ?? 1;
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
        };
      });
    }),
  );
  // the fingers' names over the columns of the top row, for the map; an index finger has two
  const names = $derived.by(() => {
    const out: { finger: string; x: number; w: number; tone: string }[] = [];
    for (const k of keys.slice(0, KEEP[0])) {
      const last = out.at(-1);
      if (last?.finger === k.finger) last.w = k.x + k.w - last.x;
      else out.push({ finger: k.finger, x: k.x, w: k.w, tone: tone(layout.fingers[k.finger]) });
    }
    return out;
  });

  let section: HTMLElement | undefined = $state();
  const capOf = (ch: string) => [...(section?.querySelectorAll<HTMLElement>("[data-key]") ?? [])].find((k) => k.dataset.key === ch);
  // a key pressed goes down and comes back, on the compositor
  function dip(ch: string, delay = 0) {
    capOf(ch)
      ?.querySelector(".face")
      ?.animate([{ translate: "0 0" }, { translate: "0 5px", offset: 0.25 }, { translate: "0 0" }], { duration: 200, delay, easing: EASE });
  }
  function press(e: KeyboardEvent) {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || reduced()) return;
    dip(e.key === " " ? " " : letterOf(e).toLowerCase());
  }

  // --- a letter opens ---
  const middle = (ch: string) => {
    const k = keys.find((c) => c.char === ch);
    return k && { x: k.x + k.w / 2 + 12, y: k.y + 24, color: k.color };
  };
  const reach = $derived.by(() => {
    const to = born ? middle(born) : undefined;
    const from = born ? middle(homeKey(layout.rows, born)) : undefined;
    if (!to || !from) return null;
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    return { from, dx, dy, color: to.color, length: Math.hypot(dx, dy), turn: Math.atan2(dy, dx) };
  });
  const homeChar = $derived(born ? homeKey(layout.rows, born) : "");
  let hand: HTMLElement | undefined = $state();
  let trail: HTMLElement | undefined = $state();
  const COMES = 620; // the colour has filled the key: the finger sets off
  const TRIP = 1500; // there, a press, and back
  $effect(() => {
    const r = reach;
    const key = born;
    if (!r || !key || !hand || !trail || reduced()) return;
    const there = `${r.dx}px ${r.dy}px`;
    const opts = { duration: TRIP * 2, delay: COMES, easing: "linear", fill: "both" } as const;
    // out, a press, back, a breath, and out again to stay
    const at = [0, 0.14, 0.26, 0.42, 0.56, 0.72, 1];
    const go = (vals: string[], prop: "translate" | "scale") => vals.map((v, i) => ({ [prop]: v, offset: at[i], easing: EASE }));
    const runs = [
      hand.animate(go(["0 0", there, there, "0 0", "0 0", there, there], "translate"), opts),
      trail.animate(go(["0 1", "1 1", "1 1", "0 1", "0 1", "1 1", "1 1"], "scale"), opts),
    ];
    if (r.length) {
      void tick().then(() => {
        dip(key, COMES + TRIP * 2 * 0.1);
        dip(key, COMES + TRIP * 2 * 0.68);
      });
    }
    return () => {
      for (const a of runs) a.cancel();
    };
  });
</script>

<svelte:window onkeydown={press} />

<section bind:this={section} aria-label={T.footer.keyboard} class="board {calm}" class:opening={born !== ""} class:wave style:height="{HEIGHT}px">
  {#each wells as w (`${w.x} ${w.y}`)}<span class="well" style:left="{w.x}px" style:top="{w.y}px" style:width="{w.w}px" style:height="{w.h}px"></span>{/each}
  {#each keys as k (k.char)}
    {@const blank = k.char === " "}
    {@const alive = k.char === born}
    <div
      class="at sharp-layer"
      class:alive
      class:home={k.char === homeChar && !alive}
      class:lead={k.char === next && next !== ""}
      style:left="{k.x}px"
      style:top="{k.y}px"
      style:width="{k.w}px"
      style:height="{k.h}px"
      style:--col={k.col}
      style:--c={k.color}
    >
      <Cap
        key={k.char}
        label={blank ? (map ? (T.fingers[k.finger] ?? "") : (space?.label ?? "")) : k.char}
        state={alive ? { fill: 1 } : blank ? { fill: space?.fill ?? 0, name: space?.label || T.name.space } : map ? { fill: 1 } : caps[k.char]}
        color={blank ? undefined : k.color}
        now={alive || (k.char === next && next !== "" && !born)}
        bump={k.home}
        pulse={pulse && k.home}
        across={blank}
      />
    </div>
  {/each}
  {#if map}
    {#each names as n (n.finger)}<span class="name tick" style:left="{n.x}px" style:width="{n.w}px" style:color={n.tone}>{fingerName(n.finger)}</span>{/each}
  {/if}
  {#if corner}<div class="at corner" style:left="{PAD + 9.75 * PITCH}px" style:top="{PAD + 3 * ROW}px" style:width="{PITCH - GAP}px" style:height="{FOOT}px">{@render corner()}</div>{/if}
  {#if reach && reach.length}
    <!-- the finger: its tip travels, and it lies from home to the key, under the key that opened -->
    <span class="path" aria-hidden="true" style:left="{reach.from.x}px" style:top="{reach.from.y}px" style:rotate="{reach.turn}rad"
      ><i bind:this={trail} style:width="{reach.length + 30}px" style:background={reach.color}></i></span
    >
    <span class="hand" bind:this={hand} aria-hidden="true" style:left="{reach.from.x}px" style:top="{reach.from.y}px" style:translate="{reach.dx}px {reach.dy}px"></span>
  {/if}
</section>

<style>
  .board {
    position: relative;
    width: 894px;
    flex: none;
    border-radius: 24px;
    background: var(--tray);
  }
  .well {
    position: absolute;
    border-radius: 12px;
    background: var(--well);
  }
  .at {
    position: absolute;
    transition: opacity 260ms var(--ease);
  }
  .guide .at:not(.lead),
  .all .at {
    opacity: 0.5;
  }
  /* while a round is typed the light moves from key to key: short, or several keys would still be fading at once */
  .guide .at {
    transition-duration: 60ms;
  }
  /* pointed at, every key says its number */
  .board:hover :global(.num) {
    opacity: 1;
  }
  .name {
    position: absolute;
    top: -32px;
    display: flex;
    justify-content: center;
    font-size: 13.5px;
    font-weight: 600;
    line-height: 20px;
    white-space: nowrap;
  }
  .opening :is(.at:not(.alive), .well) {
    opacity: 0.3;
  }
  /* where the finger rests: dim as the rest, its edge drawn in the finger's colour */
  .opening .home {
    opacity: 0.75;
  }
  .home::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: 12px;
    border: 2px solid var(--c);
  }
  /* the key that opens: up out of the board, its colour poured in from below, then a size over the rest */
  .alive {
    z-index: 2;
    scale: 1.16;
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
  .path {
    position: absolute;
    z-index: 1;
    height: 0;
    transform-origin: 0 0;
  }
  .path i {
    position: absolute;
    top: -15px;
    left: -15px;
    height: 30px;
    border-radius: 15px;
    opacity: 0.55;
    transform-origin: 15px 50%;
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
  /* light runs over the open keys, column by column */
  .wave :global(.open > .face::before) {
    animation: run 1000ms var(--ease) calc(200ms + var(--col) * 60ms) backwards;
  }
  @keyframes run {
    0% {
      opacity: 0;
    }
    25% {
      opacity: 1;
    }
  }
</style>
