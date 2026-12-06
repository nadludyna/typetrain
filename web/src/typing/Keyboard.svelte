<script lang="ts">
  // The keyboard: a whole 60% board in a brushed case. Letters open in Learn
  // wear their finger's colour; the next key is brighter and ringed; a key
  // pressed sinks for a moment. As a heatmap (stats) the open letters wear
  // the colour of their accuracy, one key is marked, and the keys hit instead
  // of it carry how many times. lettersOnly keeps the three letter rows (a phone).
  // Bare, the board is just there: no colours, nothing lit (the settings' choice).
  import type { Key, Layout } from "../core/api-types";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";

  let {
    layout,
    next = "",
    waiting = "",
    open = null,
    heat = null,
    labels = null,
    mark = "",
    slips = {},
    lettersOnly = false,
    showPct = true,
    bare = false,
  }: {
    layout: Layout;
    next?: string;
    /** waiting: the letter that opens next in Learn, outlined dashed */
    waiting?: string;
    open?: Set<string> | null;
    heat?: Record<string, number> | null;
    /** what a heatmap's keys say in place of their share (the stats' time per key) */
    labels?: Record<string, string> | null;
    mark?: string;
    slips?: Record<string, number>;
    lettersOnly?: boolean;
    showPct?: boolean;
    /** bare: no finger colours and nothing lit */
    bare?: boolean;
  } = $props();


  const U = 57; // px: a 52 px cap and its 5 px gap
  const units = (n: number) => Math.round(n * U - 5);
  const SHIFTED: Record<string, string> = {
    "`": "~", "1": "!", "2": "@", "3": "#", "4": "$", "5": "%", "6": "^", "7": "&", "8": "*", "9": "(", "0": ")",
    "-": "_", "=": "+", "[": "{", "]": "}", ";": ":", "'": '"', ",": "<", ".": ">", "/": "?", "\\": "|",
  };

  type Cap = { id: string; char: string; label: string; width: number; mod: boolean; finger: string };
  const letter = (k: Key): Cap => ({ id: k.char, char: k.char, label: k.char === " " ? "" : k.char, width: 52, mod: false, finger: k.finger });
  const plain = (ch: string): Cap => ({ id: ch, char: ch, label: ch, width: 52, mod: false, finger: "" });
  const mod = (label: string, n: number, id = label): Cap => ({ id, char: "", label, width: units(n), mod: true, finger: "" });

  const rows = $derived.by((): Cap[][] => {
    const [top = [], home = [], bottom = []] = layout.rows;
    if (lettersOnly) return [top, home, bottom].map((r) => r.filter((k) => /^[a-z]$/.test(k.char)).map(letter));
    const space = layout.rows[3]?.find((k) => k.char === " ");
    const full = [
      [..."`1234567890-="].map(plain).concat(mod("backspace", 2)),
      [mod("tab", 1.5), ...top.map(letter), { ...plain("\\"), width: units(1.5) }],
      [mod("caps", 1.75), ...home.map(letter), mod("enter", 2.25)],
      [mod("shift", 2.25, "lshift"), ...bottom.map(letter), mod("shift", 2.75, "rshift")],
      [
        mod("ctrl", 1.25, "lctrl"), mod("win", 1.25, "lwin"), mod("alt", 1.25, "lalt"),
        { ...(space ? letter(space) : plain(" ")), width: units(6.25) },
        mod("alt", 1.25, "ralt"), mod("win", 1.25, "rwin"), mod("menu", 1.25), mod("ctrl", 1.25, "rctrl"),
      ],
    ];
    // rounding can leave a row a pixel off: its last cap takes up the difference, so all rows end flush
    for (const row of full) {
      const total = row.reduce((s, c) => s + c.width, 0) + 5 * (row.length - 1);
      const last = row[row.length - 1];
      if (last) last.width += units(15) - total;
    }
    return full;
  });
  const pads = $derived(lettersOnly ? [0, 14, 43] : [0, 0, 0, 0, 0]);

  const dark = $derived(app.theme === "dark");
  const heatColor = (p: number) => (p >= 96 ? "#69c27e" : p >= 93 ? "#98b958" : p >= 89 ? "#e9c85e" : p >= 80 ? "#e99355" : "#f28885");
  const mix = (a: string, b: string, share: number) => `color-mix(in srgb, ${a} ${share}%, ${b})`;

  // A key pressed sinks: set on the one cap by hand, so a press touches one
  // element instead of asking all 61 whether it is theirs. Each cap is a layer
  // of its own: a key that lights or sinks is drawn again alone. On one layer
  // with the board a press drew a whole strip of keys again, four times the
  // graphics card's work (measured: 60 keys, 175 ms against 710 ms).
  let board = $state<HTMLElement>();
  function sink(e: KeyboardEvent) {
    board?.querySelector(`[data-key="${CSS.escape(e.key.toLowerCase())}"]`)?.setAttribute("data-down", "");
  }
  function rise() {
    for (const el of board?.querySelectorAll("[data-down]") ?? []) el.removeAttribute("data-down");
  }

  // A keycap seen from above: the top fills most of the key, the sides show as
  // a thin band all round, widest at the front, in the same colour a shade darker.
  // what the board lights: nothing when it is plain
  const lit = $derived(bare ? null : open);
  const toType = $derived(bare ? "" : next);
  const toOpen = $derived(bare ? "" : waiting);

  function look(c: Cap, next: boolean) {
    const color = heat ? heatColor(heat[c.char] ?? 100) : (layout.fingers[c.finger]?.color ?? "#a3abb5");
    const isNext = next;
    const isLit = !c.mod && c.char !== " " && c.char !== "" && (heat ? heat[c.char] !== undefined : !!lit?.has(c.char));
    const base = dark ? "#2d2e33" : "#8a8a8a";
    let top: string;
    let side: string;
    let ink: string;
    if (isNext) {
      top = mix(color, base, 84);
      side = mix(top, "#000", 66);
      ink = "#ffffff";
    } else if (isLit) {
      top = mix(color, base, 70);
      side = mix(top, "#000", 68);
      // the heatmap's colours are light (yellow, green): white on them does not read
      ink = heat ? "#16161a" : "#f5f5f7";
    } else if (c.mod) {
      [top, side, ink] = dark ? ["#131316", "#0b0b0d", "#7d7f87"] : ["#dedcd5", "#c4c2ba", "#6b6a70"];
    } else {
      [top, side, ink] = dark ? ["#18181b", "#101012", "#c9cad0"] : ["#f4f3ef", "#d6d4cc", "#2a2a2e"];
    }
    const ring =
      isNext || (mark !== "" && c.char === mark)
        ? "outline:2px solid #f2f2f2;outline-offset:2px;z-index:1;"
        : toOpen !== "" && c.char === toOpen
          ? "outline:2px dashed #e9c85e;outline-offset:2px;z-index:1;"
          : slips[c.char]
            ? "z-index:1;"
            : "";
    return {
      isNext,
      isLit,
      cap:
        `width:${c.width}px;background:linear-gradient(180deg,${mix(side, "#fff", 90)},${side} 30%,${mix(side, "#000", 82)});` +
        `box-shadow:0 0 0 1px rgb(0 0 0/${dark ? 0.55 : 0.22}),0 3px 6px rgb(0 0 0/${dark ? 0.45 : 0.18});${ring}` +
        (isNext ? "translate:0 -2px;" : ""),
      face:
        `color:${ink};background:linear-gradient(180deg,${mix(top, "#fff", 94)},${top} 45%,${mix(top, "#000", 96)});` +
        `box-shadow:0 0 0 1px ${mix(top, "#000", 70)},inset 0 1px 0 rgb(255 255 255/.14);` +
        ((isLit && !heat) || isNext ? "text-shadow:0 1px 1px rgb(0 0 0/.35);" : ""),
      pct: heat && showPct && isLit ? (labels?.[c.char] ?? `${heat[c.char]}%`) : "",
    };
  }
  // every cap's look but the next key's: worked out when the board changes, not on every key
  const looks = $derived(new Map(rows.flat().map((c) => [c.id, look(c, false)])));
</script>

<svelte:window onkeydown={sink} onkeyup={rise} />

<section
  bind:this={board}
  aria-label={T.footer.keyboard}
  class="relative inline-flex rounded-[18px] p-4 font-ui sharp-layer [contain:layout_paint] {dark
    ? 'bg-[repeating-linear-gradient(0deg,rgb(255_255_255/.022)_0_1px,rgb(0_0_0/.05)_1px_2px),linear-gradient(180deg,#19191c_0%,#121214_55%,#0c0c0e_100%)] shadow-[inset_0_1px_0_rgb(255_255_255/.16),inset_0_0_0_1px_rgb(255_255_255/.05),inset_0_-3px_0_rgb(0_0_0/.35),0_1px_0_#09090b,0_24px_48px_rgb(0_0_0/.6)]'
    : 'bg-[repeating-linear-gradient(0deg,rgb(255_255_255/.05)_0_1px,rgb(0_0_0/.035)_1px_2px),linear-gradient(180deg,#e2e3e7_0%,#c9cbd0_55%,#b4b6bc_100%)] shadow-[inset_0_1px_0_#fff,inset_0_0_0_1px_rgb(255_255_255/.35),inset_0_-3px_0_rgb(0_0_0/.18),0_1px_0_#7d8087,0_24px_48px_rgb(0_0_0/.25)]'}"
>
  <div class="flex flex-col gap-[5px] rounded-md p-1.5 {dark ? 'bg-[#050506] shadow-[inset_0_2px_6px_rgb(0_0_0/.85),0_1px_0_rgb(255_255_255/.06)]' : 'bg-[#a9a8a2] shadow-[inset_0_2px_6px_rgb(0_0_0/.25),0_1px_0_rgb(255_255_255/.6)]'}">
    {#each rows as row, r (r)}
      <div class="flex gap-[5px]" style:padding-left="{pads[r] ?? 0}px">
        {#each row as c (c.id)}
          {@const l = !heat && c.char !== "" && c.char === toType ? look(c, true) : (looks.get(c.id) ?? look(c, false))}
          <div
            class="relative h-[52px] flex-none rounded-[7px] sharp-layer data-down:translate-y-[2px]"
            data-key={c.char || undefined}
            data-lit={l.isLit || undefined}
            style={l.cap}
            aria-label={l.isNext ? `${c.char === " " ? T.name.space : c.char}: ${T.fingers[c.finger] ?? ""}` : undefined}
          >
            <span
              class="absolute inset-x-[3px] top-0.5 bottom-1.5 flex items-start rounded-md px-2 py-1.5 leading-none {c.mod
                ? 'text-[13px] font-medium tracking-[0.02em]'
                : lettersOnly
                  ? heat && showPct
                    ? 'text-[17px] font-medium uppercase'
                    : 'text-[22px] font-medium uppercase'
                  : 'text-[15px] font-medium uppercase'}"
              style={l.face}
            >
              <span class="flex flex-col gap-[3px]">
                {#if !c.mod && !lettersOnly && SHIFTED[c.char]}<span class="text-xs opacity-75">{SHIFTED[c.char]}</span>{/if}
                <span>{c.label}</span>
              </span>
              {#if l.pct}<span class="absolute right-1.5 bottom-[5px] font-mono text-xs font-semibold normal-case">{l.pct}</span>{/if}
              {#if c.char === "f" || c.char === "j"}<span class="absolute bottom-1.5 left-1/2 -ml-[5px] h-0.5 w-2.5 rounded-[1px] bg-current opacity-60"></span>{/if}
            </span>
            {#if slips[c.char]}
              <span
                class="absolute -top-2.5 -right-2.5 z-[2] grid place-items-center rounded-full bg-[#f28885] px-1.5 font-mono font-bold text-on-accent shadow-[0_0_0_2px_#0b0b0d] {lettersOnly
                  ? 'h-[30px] min-w-[30px] text-lg'
                  : 'h-6 min-w-6 text-[13px]'}">{slips[c.char]}</span
              >
            {/if}
          </div>
        {/each}
      </div>
    {/each}
  </div>
</section>
