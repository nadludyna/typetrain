<script lang="ts">
  // The board: the letters where the hands find them, in the true stagger, and the space bar under them. It is the
  // page's one picture of what you can do: each key as full as its letter is learned (typing/caps.ts says how full).
  // Everything round it on a real keyboard teaches nothing here and is left out. The next key has a fingertip on it; a
  // key pressed goes down. When a letter opens (born) the rest of the board steps back, its key comes alive in place,
  // and the finger goes there from home and back.
  import { tick } from "svelte";
  import type { Layout } from "../core/api-types";
  import { homeKey, letterOf, tone } from "../core/keys";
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
  }: {
    layout: Layout;
    caps: Caps;
    next?: string;
    /** pulse: the bumps on F and J pulse, to be felt for (Basics' first step, before its first key) */
    pulse?: boolean;
    /** map: every key in its finger's colour, open or not: which finger types which key (Board's help key) */
    map?: boolean;
    /** space: what the space bar counts, a word a press: how far, and in words */
    space?: { fill: number; label: string };
    /** calm: how far the board steps back while a round is typed (Board) */
    calm?: "" | "guide" | "all";
    /** born: a letter that opens now */
    born?: string;
    /** wave: the colours run over the board once as it comes (the first visit) */
    wave?: boolean;
  } = $props();

  // 10.75 keys and their gaps make the column of the text, so the two share both edges
  const GAP = 8;
  const PITCH = (894 + GAP) / 10.75;
  const ROW = 78;
  const TALL = ROW - GAP;
  const KEEP = [10, 10, 10, 1]; // the letters' block and the signs that square it off

  const keys = $derived(
    layout.rows.flatMap((row, r) => {
      let x = layout.offsets[r] ?? 0;
      return row.slice(0, KEEP[r]).map((k) => {
        const at = x;
        x += k.width ?? 1;
        const f = layout.fingers[k.finger];
        return { char: k.char, finger: k.finger, home: !!k.home, color: f?.color ?? "", tone: tone(f), x: at * PITCH, y: r * ROW, w: (k.width ?? 1) * PITCH - GAP };
      });
    }),
  );
  const HEIGHT = 3 * ROW + 58;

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
    return k && { x: k.x + k.w / 2, y: k.y + TALL - 26 };
  };
  const reach = $derived.by(() => {
    const to = born ? middle(born) : undefined;
    const from = born ? middle(homeKey(layout.rows, born)) : undefined;
    if (!to || !from) return null;
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    return { from, dx, dy, length: Math.hypot(dx, dy), turn: Math.atan2(dy, dx) };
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

<section bind:this={section} aria-label={T.footer.keyboard} class="board {calm}" class:opening={born !== ""} style:height="{HEIGHT}px">
  {#each keys as k (k.char)}
    {@const blank = k.char === " "}
    {@const alive = k.char === born}
    <div
      class="at sharp-layer"
      class:alive
      class:home={k.char === homeChar}
      class:wave
      class:lead={k.char === next && next !== ""}
      style:left="{k.x}px"
      style:top="{k.y}px"
      style:width="{k.w}px"
      style:height="{blank ? 58 : TALL}px"
      style:--col={k.x / PITCH}
    >
      <Cap
        key={k.char}
        label={blank ? (space?.label ?? "") : k.char}
        state={alive ? { fill: 1 } : blank ? { fill: space?.fill ?? 0, name: space?.label || T.name.space } : map ? { fill: 1 } : caps[k.char]}
        color={blank ? undefined : k.color}
        tone={blank ? undefined : k.tone}
        now={k.char === next && next !== "" && !born}
        bump={k.home}
        pulse={pulse && k.home}
        across={blank}
      />
    </div>
  {/each}
  {#if reach}
    <!-- the finger: its tip travels, and it lies from home to the key -->
    <span class="way" aria-hidden="true" style:left="{reach.from.x}px" style:top="{reach.from.y}px" style:rotate="{reach.turn}rad"
      ><i bind:this={trail} style:width="{reach.length ? reach.length + 36 : 0}px" style:margin-left="-18px"></i></span
    >
    <span class="hand" bind:this={hand} aria-hidden="true" style:left="{reach.from.x}px" style:top="{reach.from.y}px" style:translate="{reach.dx}px {reach.dy}px"></span>
  {/if}
</section>

<style>
  .board {
    position: relative;
    width: 894px;
    flex: none;
  }
  .at {
    position: absolute;
    transition: opacity 260ms var(--ease);
  }
  .guide .at:not(.lead),
  .all .at {
    opacity: 0.55;
  }
  .guide .lead {
    transition-duration: 60ms;
  }
  /* pointed at, every key says its number */
  .board:hover :global(.num) {
    opacity: 1;
  }
  .opening .at:not(.alive, .home) {
    opacity: 0.28;
  }
  /* the key that opens: up out of the board, its colour poured in from below, then a size over the rest */
  .alive {
    z-index: 2;
    scale: 1.14;
    animation: alive 900ms var(--ease) backwards;
  }
  @keyframes alive {
    0% {
      scale: 0.9;
    }
    45% {
      scale: 1.34;
    }
  }
  .alive :global(.pour) {
    animation: pour 560ms var(--ease) 120ms backwards;
  }
  .alive :global(.turned) {
    animation: turned 560ms var(--ease) 120ms backwards;
  }
  @keyframes pour {
    from {
      translate: 0 100%;
    }
  }
  @keyframes turned {
    from {
      translate: 0 -100%;
    }
  }
  .way {
    position: absolute;
    z-index: 3;
    height: 0;
    transform-origin: 0 0;
  }
  .way i {
    position: absolute;
    top: -18px;
    left: 0;
    height: 36px;
    border-radius: 18px;
    background: var(--tip);
    opacity: 0.3;
    transform-origin: 0 50%;
  }
  .hand {
    position: absolute;
    z-index: 4;
    width: 28px;
    height: 28px;
    margin: -14px 0 0 -14px;
    border-radius: 50%;
    background: var(--tip);
    box-shadow: 0 0 0 4px var(--tip-edge);
  }
  .wave :global(.pour) {
    animation: wave 1100ms var(--ease) calc(var(--col) * 55ms) backwards;
  }
  .wave :global(.turned) {
    animation: wave-back 1100ms var(--ease) calc(var(--col) * 55ms) backwards;
  }
  @keyframes wave {
    0% {
      translate: 0 100%;
    }
    40% {
      translate: 0 0;
    }
  }
  @keyframes wave-back {
    0% {
      translate: 0 -100%;
    }
    40% {
      translate: 0 0;
    }
  }
</style>
