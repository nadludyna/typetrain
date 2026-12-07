<script lang="ts">
  // The keyboard: the letters alone, flat, and on a typing screen the space bar under them and the semicolon beside
  // L, the right little finger's home, which Basics types. A letter open wears
  // its finger's colour, one not open yet a plain grey legend, and the next key is lit in its finger's
  // colour. As a heatmap (stats) the letters wear the colour of their measure with the value small under the
  // letter, one key is marked, and the keys hit instead of it carry how many times.
  import type { Layout } from "../core/api-types";
  import { T } from "../core/texts.svelte";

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

  type Cap = { char: string; color: string; finger: string; bump: boolean; x: number; y: number; width: number };

  // Where each key stands comes from the layout: its row's offset and the widths of the keys before it, the keys
  // that are not letters counted and left out, so the letters keep the stagger of the real board.
  const board = $derived.by(() => {
    const caps: Cap[] = [];
    let y = 0;
    layout.rows.forEach((row, r) => {
      let x = layout.offsets[r] ?? 0;
      let kept = false;
      for (const k of row) {
        const units = k.width ?? 1;
        if (/^[a-z]$/.test(k.char) || (!heat && (k.char === " " || k.char === ";"))) {
          const color = layout.fingers[k.finger]?.color ?? "#a3abb5";
          caps.push({ char: k.char, color, finger: k.finger, bump: !!k.home, x: x * PITCH, y, width: units * PITCH - GAP });
          kept = true;
        }
        x += units;
      }
      if (kept) y += PITCH;
    });
    const left = Math.min(...caps.map((c) => c.x));
    for (const c of caps) c.x -= left;
    return { caps, width: Math.max(0, ...caps.map((c) => c.x + c.width)), height: Math.max(0, y - GAP) };
  });

  const heatColor = (p: number) => (p >= 96 ? "#69c27e" : p >= 93 ? "#98b958" : p >= 89 ? "#e9c85e" : p >= 80 ? "#e99355" : "#f28885");
</script>

<!-- a heatmap's padding, taken back by the margin, is room for the badges past the outer keys: the board's paint stops
     at its box. Each key is a layer of its own (sharp-layer): a key that lights is drawn again alone, not with a strip
     of the board (measured on the old board: 175 ms against 710 ms of the graphics card's work for 60 keys). -->
<section
  aria-label={T.footer.keyboard}
  class="relative box-content font-mono [contain:layout_paint] {heat ? '-m-3 p-3' : ''}"
  style:width="{board.width}px"
  style:height="{board.height}px"
>
  {#each board.caps as c (c.char)}
    {@const value = heat ? heat[c.char] : undefined}
    {@const lit = heat ? value !== undefined : c.char === " " || !open || open.has(c.char)}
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
    >
      {#if c.char !== " "}<span>{c.char}</span>{/if}
      {#if value !== undefined && showPct}<span class="text-[10px] font-normal" data-value>{labels?.[c.char] ?? `${value}%`}</span>{/if}
      {#if slips[c.char]}
        <span class="absolute -top-2.5 -right-2.5 grid h-6 min-w-6 place-items-center rounded-full bg-bad px-1.5 text-[13px] font-bold text-on-accent"
          >{slips[c.char]}</span
        >
      {/if}
    </div>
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
    box-shadow:
      inset 0 0 0 1px var(--key-line),
      inset 0 -2px 0 var(--key-edge);
    color: var(--key-off);
    font-size: 15px;
    font-weight: 400;
    line-height: 1;
  }
  /* an open letter in its colour and bold: open and closed differ in weight too, not in hue alone */
  .lit {
    color: var(--c);
    font-weight: 600;
  }
  /* on paper a finger's colour is too pale for a legend: the same hue and as much colour, at one lightness that
     reads on the key: mixed with black, the colour would go with the light and every key read near black */
  :global([data-theme="light"]) .lit {
    color: oklch(from var(--c) 0.48 c h);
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
  .waiting {
    outline: 2px dashed var(--color-accent);
    outline-offset: -2px;
  }
  :global([data-theme="light"]) .waiting {
    outline-color: var(--accent-edge);
  }
  /* the next key: no transition, it jumps, so a key press redraws two keys once and moves nothing */
  .now {
    background: color-mix(in srgb, var(--c) 22%, var(--surface));
    color: var(--c);
    box-shadow: inset 0 0 0 2px var(--c);
  }
  /* its face is tinted with the colour, so its legend a step darker to read on it */
  :global([data-theme="light"]) .now {
    color: oklch(from var(--c) 0.42 c h);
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
