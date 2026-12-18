<script lang="ts">
  // The keyboard. On a typing screen the whole main block of a real board, even at both ends: the letters, the signs
  // beside them in a quiet grey, and the keys around them (tab, caps, the shifts, enter, the ones by the space bar)
  // drawn as outlines, so it reads as one keyboard and not as letters cut out of one. A letter open wears its finger's
  // colour, one not open yet a plain grey legend, and the next key lights in its finger's colour, fading in; a key
  // pressed dips. As a heatmap (stats) the letters alone wear the colour of their measure with the value small under
  // the letter, one key is marked, and the keys hit instead of it carry how many times.
  import type { Layout } from "../core/api-types";
  import { letterOf, tone } from "../core/keys";
  import { EASE, reduced } from "../core/motion";
  import { T } from "../core/texts.svelte";
  import { tip } from "../ui/tip";

  let {
    layout,
    next = "",
    waiting = "",
    from = "",
    pulse = false,
    open = null,
    heat = null,
    labels = null,
    mark = "",
    slips = {},
    showPct = true,
  }: {
    layout: Layout;
    next?: string;
    /** waiting: the letter that opens next in Learn, ringed dashed */
    waiting?: string;
    /** from: the key a finger reaches out from for the next one (a new letter's card), ringed dashed in its colour */
    from?: string;
    /** pulse: the bumps on F and J pulse, to be felt for (Basics' first step, before its first key) */
    pulse?: boolean;
    /** open: the letters in their finger's colour; null, every letter */
    open?: Set<string> | null;
    heat?: Record<string, number> | null;
    /** what a heatmap's keys say in place of their share (the stats' time per key) */
    labels?: Record<string, string> | null;
    mark?: string;
    slips?: Record<string, number>;
    showPct?: boolean;
  } = $props();

  const KEY = 46;
  const GAP = 7;
  const PITCH = KEY + GAP;

  type Cap = { id: string; char: string; color: string; finger: string; bump: boolean; x: number; y: number; width: number };

  // a standard board's main block, in keys: the width of every row, the keys left of the letters on each, and the
  // space bar with the modifiers beside it
  const ROW = 15;
  const BEFORE = [1.5, 1.75, 2.25];
  const SPACE = 6.25;
  const MODS = 1.25;

  // Where each key stands comes from the layout: its row's offset and the widths of the keys before it. A heatmap
  // keeps the letters alone, in the stagger of the real board; a typing screen draws every key of the main block.
  const board = $derived.by(() => {
    const caps: Cap[] = [];
    const blank = (id: string, x: number, y: number, units: number) =>
      caps.push({ id, char: "", color: "", finger: "", bump: false, x: x * PITCH, y, width: units * PITCH - GAP });
    let y = 0;
    layout.rows.forEach((row, r) => {
      const whole = !heat;
      const space = row.length === 1 && row[0]?.char === " ";
      let x = whole ? (space ? 0 : (BEFORE[r] ?? 0)) : (layout.offsets[r] ?? 0);
      if (whole && space) {
        for (let i = 0; i < 3; i++) blank(`mod-${r}-l${i}`, i * MODS, y, MODS);
        x = 3 * MODS;
      } else if (whole) blank(`mod-${r}-l`, 0, y, x);
      let kept = false;
      for (const k of row) {
        const units = whole && space ? SPACE : (k.width ?? 1);
        if (whole || /^[a-z]$/.test(k.char)) {
          const color = tone(layout.fingers[k.finger]);
          caps.push({ id: k.char, char: k.char, color, finger: k.finger, bump: !!k.home, x: x * PITCH, y, width: units * PITCH - GAP });
          kept = true;
        }
        x += units;
      }
      if (whole && space) for (let i = 0; i < 4; i++) blank(`mod-${r}-r${i}`, x + i * MODS, y, MODS);
      else if (whole && ROW - x >= 0.75) blank(`mod-${r}-r`, x, y, ROW - x);
      if (kept) y += PITCH;
    });
    const left = Math.min(...caps.map((c) => c.x));
    for (const c of caps) c.x -= left;
    return { caps, width: Math.max(0, ...caps.map((c) => c.x + c.width)), height: Math.max(0, y - GAP) };
  });

  // a key pressed dips and comes back: scale and a pixel down, on the compositor (each key is a layer of its own)
  let section: HTMLElement | undefined = $state();
  function dip(e: KeyboardEvent) {
    if (heat || e.repeat || e.altKey || e.ctrlKey || e.metaKey || !section || reduced()) return;
    const ch = e.key === " " ? " " : letterOf(e).toLowerCase();
    const cap = [...section.querySelectorAll<HTMLElement>("[data-key]")].find((k) => k.dataset.key === ch);
    cap?.animate([{ scale: "1", translate: "0 0" }, { scale: "0.93", translate: "0 1px", offset: 0.3 }, { scale: "1", translate: "0 0" }], {
      duration: 180,
      easing: EASE,
    });
  }

  const heatColor = (p: number) => (p >= 96 ? "#69c27e" : p >= 93 ? "#98b958" : p >= 89 ? "#e9c85e" : p >= 80 ? "#e99355" : "#f28885");
</script>

<!-- a heatmap's padding, taken back by the margin, is room for the badges past the outer keys: the board's paint stops
     at its box. Each key is a layer of its own (sharp-layer): a key that lights is drawn again alone, not with a strip
     of the board (measured on the old board: 175 ms against 710 ms of the graphics card's work for 60 keys). -->
<svelte:window onkeydown={dip} />

<section
  bind:this={section}
  aria-label={T.footer.keyboard}
  class="relative box-content font-mono [contain:layout_paint] {heat ? '-m-3 p-3' : ''}"
  style:width="{board.width}px"
  style:height="{board.height}px"
>
  {#each board.caps as c (c.id)}
    {#if c.char === ""}
      <div class="key mod sharp-layer" aria-hidden="true" style:left="{c.x}px" style:top="{c.y}px" style:width="{c.width}px" style:height="{KEY}px"></div>
    {:else}
    {@const value = heat ? heat[c.char] : undefined}
    {@const lit = heat ? value !== undefined : c.char === " " || ((!open || open.has(c.char)) && /^[a-z;]$/.test(c.char))}
    <div
      class="key sharp-layer"
      class:lit
      class:bump={c.bump && !heat}
      class:pulse={pulse && c.bump && !heat}
      class:heat={value !== undefined}
      class:now={!heat && c.char === next}
      class:waiting={!heat && waiting !== "" && c.char === waiting}
      class:from={!heat && from !== "" && c.char === from}
      class:marked={!!heat && mark !== "" && c.char === mark}
      data-key={c.char}
      data-lit={(lit && c.char !== " ") || undefined}
      aria-disabled={!lit || undefined}
      aria-label={!heat && c.char === next ? `${c.char === " " ? T.name.space : c.char}: ${T.fingers[c.finger] ?? ""}` : undefined}
      style:left="{c.x}px"
      style:top="{c.y}px"
      style:width="{c.width}px"
      style:height="{KEY}px"
      style:--c={value === undefined ? c.color : heatColor(value)}
      use:tip={value !== undefined && !showPct ? `${c.char}: ${labels?.[c.char] ? `${labels[c.char]} ${T.live.ms}` : `${value}%`}` : undefined}
    >
      {#if c.char !== " "}<span>{c.char}</span>{/if}
      {#if value !== undefined && showPct}<span class="text-[10px] font-normal" data-value>{labels?.[c.char] ?? `${value}%`}</span>{/if}
      {#if slips[c.char]}
        <span class="absolute -top-2.5 -right-2.5 grid h-6 min-w-6 place-items-center rounded-full bg-bad px-1.5 text-[13px] font-bold text-on-accent"
          >{slips[c.char]}</span
        >
      {/if}
    </div>
    {/if}
  {/each}
</section>

<style>
  .key {
    position: absolute;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    border-radius: 9px;
    background: var(--surface);
    /* a keycap: its top, a rim of light over it and its side under it, 3px, so it reads as a key standing on the page */
    box-shadow:
      inset 0 0 0 1px var(--key-line),
      inset 0 1px 0 var(--key-top),
      inset 0 -3px 0 var(--key-edge);
    color: var(--key-off);
    font-size: 16px;
    font-weight: 400;
    line-height: 1;
  }
  /* an open letter in its colour and bold: open and closed differ in weight too, not in hue alone */
  .lit {
    color: var(--c);
    font-weight: 600;
  }
  .bump::after {
    content: "";
    position: absolute;
    bottom: 8px;
    width: 10px;
    height: 2px;
    border-radius: 1px;
    background: currentColor;
    opacity: 0.6;
  }
  /* the bump pulses in opacity alone; none with reduced motion (app.css) */
  .pulse::after {
    animation: bump-pulse 1100ms var(--ease) infinite alternate;
  }
  @keyframes bump-pulse {
    from {
      opacity: 0.25;
    }
    to {
      opacity: 1;
    }
  }
  .from {
    outline: 2px dashed var(--c);
    outline-offset: -2px;
  }
  /* the letter that opens next: a hollow ring in the accent, as the rail's next station is */
  .waiting {
    box-shadow:
      inset 0 0 0 2px var(--color-accent),
      inset 0 -3px 0 var(--key-edge);
  }
  :global([data-theme="light"]) .waiting {
    box-shadow:
      inset 0 0 0 2px var(--accent-edge),
      inset 0 -3px 0 var(--key-edge);
  }
  /* the keys around the letters: only their outline, so the board reads whole while nothing is typed on them draws
     the eye from the letters */
  .mod {
    background: transparent;
    box-shadow: inset 0 0 0 1px var(--ghost);
    opacity: 0.6;
  }
  /* the next key: its light is a layer over the key that fades in and out, opacity alone, so a key press repaints
     nothing and moves nothing; the legend stays over it */
  .key::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: color-mix(in srgb, var(--c) 22%, transparent);
    box-shadow: inset 0 0 0 2px var(--c);
    opacity: 0;
    transition: opacity 120ms var(--ease);
  }
  .key > span {
    position: relative;
  }
  .now {
    color: var(--c);
  }
  .now::before {
    opacity: 1;
  }
  /* a heatmap's key: filled with its measure's colour, the legend dark on it in either theme */
  .heat {
    background: color-mix(in srgb, var(--c) 80%, var(--surface));
    color: #141414;
  }
  :global([data-theme="light"]) .heat {
    color: #141414;
  }
  .marked {
    box-shadow: inset 0 0 0 2px var(--ink);
  }
</style>
