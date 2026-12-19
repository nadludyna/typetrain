<script lang="ts">
  // The keyboard. On a typing screen a whole 60 % board in a brushed case, its keycaps standing up: a letter open
  // wears its finger's colour on its cap, the next key is a shade brighter, raised and ringed, and a key pressed dips.
  // As a map of the fingers every cap, the modifiers too, wears its finger's colour.
  // As a heatmap (stats) the letters alone, flat, wear the colour of their measure with the value small under the
  // letter, one key is marked, and the keys hit instead of it carry how many times.
  import type { Layout } from "../core/api-types";
  import { letterOf, tone } from "../core/keys";
  import { EASE, reduced } from "../core/motion";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { tip } from "../ui/tip";

  let {
    layout,
    next = "",
    from = "",
    pulse = false,
    open = null,
    heat = null,
    labels = null,
    mark = "",
    slips = {},
    showPct = true,
    map = false,
  }: {
    layout: Layout;
    next?: string;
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
    /** map: every key in its finger's colour, open or not: which finger types which key (Board's help button) */
    map?: boolean;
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

  // --- the typing screen's board: rows of caps, as a real 60 % board has them ---
  const U = 57; // px: a 52 px cap and its 5 px gap
  const units = (n: number) => Math.round(n * U - 5);
  const SHIFTED: Record<string, string> = {
    "`": "~", "1": "!", "2": "@", "3": "#", "4": "$", "5": "%", "6": "^", "7": "&", "8": "*", "9": "(", "0": ")",
    "-": "_", "=": "+", "[": "{", "]": "}", ";": ":", "'": '"', ",": "<", ".": ">", "/": "?", "\\": "|",
  };
  type Key3 = { id: string; char: string; label: string; width: number; mod: boolean; finger: string; bump: boolean };
  const typed = (char: string, finger: string, bump = false): Key3 => ({ id: char, char, label: char === " " ? "" : char, width: 52, mod: false, finger, bump });
  // the keys out of the layout's rows, with the finger a touch typist gives them: the number row by column, the
  // backslash and the modifiers to the pinky of their side, the alts to the thumbs
  const REACH: Record<string, string> = {
    "`": "lp", "1": "lp", "2": "lr", "3": "lm", "4": "li", "5": "li", "6": "ri", "7": "ri", "8": "rm", "9": "rr", "0": "rp",
    "-": "rp", "=": "rp", "\\": "rp",
  };
  const plain = (char: string): Key3 => typed(char, REACH[char] ?? "");
  const modKey = (label: string, n: number, finger: string, id = label): Key3 => ({ id, char: "", label, width: units(n), mod: true, finger, bump: false });
  const rows = $derived.by((): Key3[][] => {
    const [top = [], home = [], bottom = []] = layout.rows;
    const of = (r: typeof top) => r.map((k) => typed(k.char, k.finger, !!k.home));
    const space = layout.rows[3]?.find((k) => k.char === " ");
    const full = [
      [..."`1234567890-="].map(plain).concat(modKey("backspace", 2, "rp")),
      [modKey("tab", 1.5, "lp"), ...of(top), { ...plain("\\"), width: units(1.5) }],
      [modKey("caps", 1.75, "lp"), ...of(home), modKey("enter", 2.25, "rp")],
      [modKey("shift", 2.25, "lp", "lshift"), ...of(bottom), modKey("shift", 2.75, "rp", "rshift")],
      [
        modKey("ctrl", 1.25, "lp", "lctrl"), modKey("win", 1.25, "lp", "lwin"), modKey("alt", 1.25, "th", "lalt"),
        { ...typed(" ", space?.finger ?? "th"), width: units(6.25) },
        modKey("alt", 1.25, "th", "ralt"), modKey("win", 1.25, "rp", "rwin"), modKey("menu", 1.25, "rp"), modKey("ctrl", 1.25, "rp", "rctrl"),
      ],
    ];
    // rounding can leave a row a pixel off: its last cap takes up the difference, so all rows end flush
    for (const row of full) {
      const total = row.reduce((sum, c) => sum + c.width, 0) + 5 * (row.length - 1);
      const last = row[row.length - 1];
      if (last) last.width += units(15) - total;
    }
    return full;
  });

  // a cap's colours: its top, its side (a shade darker) and its legend, which takes black or white, whichever reads
  // better on the top
  const hex = (c: string) => {
    const h = c.replace("#", "");
    return [0, 2, 4].map((i) => Number.parseInt(h.slice(i, i + 2), 16));
  };
  const css = (c: number[]) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;
  const mix = (a: string, b: string, share: number) => {
    const [x, y] = [hex(a), hex(b)];
    return css(x.map((v, i) => (v * share + (y[i] ?? 0) * (100 - share)) / 100));
  };
  const lum = (c: string) => {
    const [r = 0, g = 0, b = 0] = hex(c).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
  };
  const inkOn = (top: string) => (contrast(top, "#f5f5f7") >= contrast(top, "#16161a") ? "#f5f5f7" : "#16161a");
  /** a lit top with its legend: a colour in the middle, that neither black nor white reads on at 4.5:1, steps away from
   * its legend's until one does */
  function readable(color: string): { top: string; ink: string } {
    let top = color;
    const ink = inkOn(top);
    for (let i = 0; i < 20 && contrast(top, ink) < 4.5; i++) top = mix(top, ink === "#16161a" ? "#ffffff" : "#000000", 95);
    return { top, ink };
  }
  const dark = $derived(app.theme === "dark");
  type Look = { top: string; side: string; ink: string };
  function lookOf(c: Key3, lit: boolean, next: boolean): Look {
    const color = layout.fingers[c.finger]?.color ?? "#a3abb5";
    const base = dark ? "#2d2e33" : "#8a8a8a";
    if (next || lit) {
      const { top, ink } = readable(mix(color, base, next ? 84 : 70));
      return { top, side: mix(top, "#000000", next ? 66 : 68), ink };
    }
    if (c.mod) return dark ? { top: "#131316", side: "#0b0b0d", ink: "#7d7f87" } : { top: "#dedcd5", side: "#c4c2ba", ink: "#6b6a70" };
    return dark ? { top: "#18181b", side: "#101012", ink: "#c9cad0" } : { top: "#f4f3ef", side: "#d6d4cc", ink: "#2a2a2e" };
  }
  const isOpen = (c: Key3) => !c.mod && (c.char === " " || ((!open || open.has(c.char)) && /^[a-z;]$/.test(c.char)));
  const vars = (l: Look, n: Look) => `--top:${l.top};--side:${l.side};--ink:${l.ink};--top-now:${n.top};--side-now:${n.side};--ink-now:${n.ink}`;
</script>

<!-- a heatmap's padding, taken back by the margin, is room for the badges past the outer keys: the board's paint stops
     at its box. Each key is a layer of its own (sharp-layer): a key that lights is drawn again alone, not with a strip
     of the board (measured on the old board: 175 ms against 710 ms of the graphics card's work for 60 keys). -->
<svelte:window onkeydown={dip} />

{#if heat}
<section
  bind:this={section}
  aria-label={T.footer.keyboard}
  class="relative -m-3 box-content p-3 font-mono [contain:layout_paint]"
  style:width="{board.width}px"
  style:height="{board.height}px"
>
  {#each board.caps as c (c.id)}
    {#if c.char !== ""}
    {@const value = heat ? heat[c.char] : undefined}
    {@const lit = heat ? value !== undefined : c.char === " " || ((!open || open.has(c.char)) && /^[a-z;]$/.test(c.char))}
    <div
      class="key sharp-layer"
      class:lit
      class:bump={c.bump && !heat}
      class:pulse={pulse && c.bump && !heat}
      class:heat={value !== undefined}
      class:now={!heat && c.char === next}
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
{:else}
<section
  bind:this={section}
  aria-label={T.footer.keyboard}
  class="relative inline-flex rounded-[18px] p-4 font-ui sharp-layer [contain:layout_paint] {dark
    ? 'bg-[repeating-linear-gradient(0deg,rgb(255_255_255/.022)_0_1px,rgb(0_0_0/.05)_1px_2px),linear-gradient(180deg,#19191c_0%,#121214_55%,#0c0c0e_100%)] shadow-[inset_0_1px_0_rgb(255_255_255/.16),inset_0_0_0_1px_rgb(255_255_255/.05),inset_0_-3px_0_rgb(0_0_0/.35),0_1px_0_#09090b,0_24px_48px_rgb(0_0_0/.6)]'
    : 'bg-[repeating-linear-gradient(0deg,rgb(255_255_255/.05)_0_1px,rgb(0_0_0/.035)_1px_2px),linear-gradient(180deg,#e2e3e7_0%,#c9cbd0_55%,#b4b6bc_100%)] shadow-[inset_0_1px_0_#fff,inset_0_0_0_1px_rgb(255_255_255/.35),inset_0_-3px_0_rgb(0_0_0/.18),0_1px_0_#7d8087,0_24px_48px_rgb(0_0_0/.25)]'}"
>
  <!-- the well the caps stand in -->
  <div class="flex flex-col gap-[5px] rounded-md p-1.5 {dark ? 'bg-[#050506] shadow-[inset_0_2px_6px_rgb(0_0_0/.85),0_1px_0_rgb(255_255_255/.06)]' : 'bg-[#a9a8a2] shadow-[inset_0_2px_6px_rgb(0_0_0/.25),0_1px_0_rgb(255_255_255/.6)]'}">
    {#each rows as row, r (r)}
      <div class="flex gap-[5px]">
        {#each row as c (c.id)}
          {@const lit = map ? c.finger !== "" : isOpen(c)}
          <div
            class="cap sharp-layer"
            class:mod={c.mod}
            class:now={c.char !== "" && c.char === next}
            class:bump={c.bump}
            class:pulse={pulse && c.bump}
            class:from={from !== "" && c.char === from}
            data-key={c.char || undefined}
            data-lit={(lit && c.char !== " " && c.char !== "") || undefined}
            aria-disabled={(c.char !== "" && !lit) || undefined}
            aria-hidden={c.char === "" || undefined}
            aria-label={c.char !== "" && c.char === next ? `${c.char === " " ? T.name.space : c.char}: ${T.fingers[c.finger] ?? ""}` : undefined}
            style:width="{c.width}px"
            style={vars(lookOf(c, lit && (map || c.char !== " "), false), lookOf(c, true, true))}
          >
            {#if c.label}<span class="legend">
                {#if !c.mod && SHIFTED[c.char]}<span class="text-xs opacity-75">{SHIFTED[c.char]}</span>{/if}
                <span>{c.label}</span>
              </span>{/if}
          </div>
        {/each}
      </div>
    {/each}
  </div>
</section>
{/if}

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
  /* a keycap seen from above: its top in one colour with a soft light on it, its side a thin band round it, widest
     at the front; it stands on the well with a hard dark edge and a soft shadow */
  .cap {
    position: relative;
    height: 52px;
    flex: none;
    border-radius: 7px;
    color: var(--ink);
    background-color: var(--top);
    background-image: linear-gradient(180deg, rgb(255 255 255 / 0.07), transparent 45%, rgb(0 0 0 / 0.06));
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.14),
      inset 0 -6px 0 var(--side),
      inset 0 0 0 3px var(--side),
      0 0 0 1px rgb(0 0 0 / 0.5),
      0 3px 6px rgb(0 0 0 / 0.4);
  }
  :global([data-theme="light"]) .cap {
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.5),
      inset 0 -6px 0 var(--side),
      inset 0 0 0 3px var(--side),
      0 0 0 1px rgb(0 0 0 / 0.22),
      0 3px 6px rgb(0 0 0 / 0.18);
  }
  .legend {
    position: absolute;
    top: 7px;
    left: 10px;
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 15px;
    font-weight: 500;
    line-height: 1;
    text-transform: uppercase;
  }
  .cap.mod .legend {
    font-size: 13px;
    letter-spacing: 0.02em;
    text-transform: none;
  }
  .cap.bump::after {
    content: "";
    position: absolute;
    bottom: 11px;
    left: calc(50% - 5px);
    width: 10px;
    height: 2px;
    border-radius: 1px;
    background: currentColor;
    opacity: 0.6;
  }
  .cap.pulse::after {
    animation: bump-pulse 1100ms var(--ease) infinite alternate;
  }
  /* the next key: a shade brighter, a step up, ringed */
  .cap.now {
    z-index: 1;
    color: var(--ink-now);
    background-color: var(--top-now);
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.18),
      inset 0 -6px 0 var(--side-now),
      inset 0 0 0 3px var(--side-now),
      0 0 0 1px rgb(0 0 0 / 0.5),
      0 3px 6px rgb(0 0 0 / 0.4);
    translate: 0 -2px;
    outline: 2px solid var(--ink-ring, #f2f2f2);
    outline-offset: 2px;
  }
  :global([data-theme="light"]) .cap.now {
    --ink-ring: #18181b;
  }
  .cap.from {
    z-index: 1;
    outline: 2px dashed var(--top-now);
    outline-offset: 2px;
  }
</style>
