<script lang="ts">
  // A small hand pinned to the next key: the hand that types it, the finger for the key in its colour with its tip
  // on it, the thumb on the space bar. Key positions are read from the board itself, so the hand follows any size.
  // The drawing never changes shape: a key moves it whole, one transform, so a press costs the browser next to
  // nothing. The hand stays inside the board, in one calm tone, the finger in use in the colour its key wears.
  import { tone } from "../core/keys";
  import { app } from "../core/state.svelte";

  let { board, target = "" }: { board: HTMLElement | undefined; target?: string } = $props();

  const FINGERS = ["lp", "lr", "lm", "li", "ri", "rm", "rr", "rp"];
  // the left hand, pinky to index: each finger's tip, where it joins the palm, and its half width
  // at the base and the tip. A finger is drawn from its base to its tip, so it stays on the hand.
  const SHAPE = [
    { tip: [17.95, 31.3], base: [22.8, 66], half: 6.2, r: 5.1 },
    { tip: [34, 18.7], base: [36.2, 60], half: 7, r: 5.7 },
    { tip: [50, 13.9], base: [50.5, 57.5], half: 7.3, r: 5.9 },
    { tip: [67.3, 21.3], base: [64.6, 60], half: 7, r: 5.7 },
  ] as const;
  const THUMB_TIP = [86.5, 58] as const; // the round of the thumb's tip, as the thumb is turned below
  const THUMB = "M63.5 82L64.8 45.1A6.1 6.1 0 0 1 77.2 45.1L78.5 82Z";
  const PALM =
    "M14.5 50C14.5 43 20 39.5 28 38.8C34 38.2 39.5 37.8 44.5 37.8C49.5 37.8 55 38.2 61 38.8C69 39.5 74.5 43 74.5 50C74.5 60 71 68 66 74L64 84H25L23 74C18 68 14.5 60 14.5 50Z";
  const TOP = -12; // the drawing's viewBox starts here
  const SIZE = 0.55; // the hand smaller than the home row would give it: it points at its key and leaves the letters beside it in view
  // where a tip rests, in rows of keys under its key's centre: a finger on the key's lower half, so the
  // key's letter (top left) stays in view; the thumb over the space bar's upper edge, so the palm,
  // which hangs under the thumb, is whole above the fade
  const REST = 0.22;
  const THUMB_REST = -0.3;
  // The hand is taller than the rows under the home row, so its palm always reaches the board's lower
  // edge. It fades out over the case's lower lip and is gone before the edge: the layer is a few pixels
  // taller than the case, and a hand cut there shows under the keyboard.
  const FADE = "linear-gradient(to bottom, #000 calc(100% - 44px), transparent calc(100% - 12px))";

  const f1 = (n: number) => n.toFixed(1);
  const p = (x: number, y: number) => `${f1(x)} ${f1(y)}`;
  // each finger drawn once: a band from its base on the palm to its round tip
  const PATHS = SHAPE.map(({ tip, base, half, r }) => {
    const a = Math.atan2(base[1] - tip[1], base[0] - tip[0]);
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    return `M${p(base[0] + nx * half, base[1] + ny * half)}L${p(tip[0] + nx * r, tip[1] + ny * r)}A${f1(r)} ${f1(r)} 0 0 1 ${p(tip[0] - nx * r, tip[1] - ny * r)}L${p(base[0] - nx * half, base[1] - ny * half)}Z`;
  });

  const dark = $derived(app.theme === "dark");
  // one calm tone for the hand, off the board in either theme, and only the finger in use in its
  // colour: it says which finger, the rest is just a hand. Solid, with a soft shadow.
  // palm and fingers are one piece of skin: one tone, one outline round the whole hand, no seam where a finger
  // joins the palm
  const skin = $derived(dark ? "#26262c" : "#9a9aa2");
  const edge = $derived(dark ? "rgb(255 255 255/.16)" : "rgb(255 255 255/.75)");
  // the finger in use gets a thin rim of its own: on a key of the same colour it would melt into the key
  const rim = $derived(dark ? "rgb(255 255 255/.6)" : "rgb(0 0 0/.4)");
  const RIM = 1.6; // its width, in the drawing's units; the calm edge is 1.2
  // the finger's colour as the layout gives it, in this theme's shade: the same as its key's
  const colorOf = (id: string) => {
    const f = app.layout?.fingers[id];
    return f ? tone(f) : "";
  };
  const fingerOf = $derived(new Map(app.layout?.rows.flat().map((k) => [k.char, FINGERS.indexOf(k.finger)]) ?? []));

  // key centres in the board's own pixels (the screen round it may be scaled)
  let centres = $state<Map<string, [number, number]>>(new Map());
  function read() {
    if (!board) return;
    const box = board.getBoundingClientRect();
    const k = box.width / (board.offsetWidth || 1);
    const map = new Map<string, [number, number]>();
    for (const el of board.querySelectorAll<HTMLElement>("[data-key]")) {
      const r = el.getBoundingClientRect();
      map.set(el.dataset.key ?? "", [(r.left + r.width / 2 - box.left) / k, (r.top + r.height / 2 - box.top) / k]);
    }
    centres = map;
  }
  $effect(() => {
    if (!board) return;
    read();
    const watch = new ResizeObserver(read);
    watch.observe(board);
    return () => watch.disconnect();
  });

  // pixels per drawing unit, from the spread of the home row
  const scale = $derived.by(() => {
    const a = centres.get("a");
    const f = centres.get("f");
    return a && f ? (SIZE * (f[0] - a[0])) / (SHAPE[3].tip[0] - SHAPE[0].tip[0]) : 0;
  });

  // the distance between two rows of keys: where a tip rests is counted in it
  const pitch = $derived.by(() => {
    const a = centres.get("a");
    const q = centres.get("q");
    return a && q ? a[1] - q[1] : 0;
  });

  // which hand, which finger (0 pinky .. 3 index, 4 the thumb) and where the hand stands
  const hand = $derived.by(() => {
    const key = target ? centres.get(target) : undefined;
    if (!key || !scale) return undefined;
    const f = target === " " ? 7 : (fingerOf.get(target) ?? -1); // space: the right thumb
    if (f < 0) return undefined;
    const right = f > 3;
    const finger = target === " " ? 4 : right ? 7 - f : f;
    const [tx, ty] = finger === 4 ? THUMB_TIP : (SHAPE[finger] ?? SHAPE[2]).tip;
    // the tip on the key; the right hand is the left one mirrored
    const x = key[0] - (right ? 100 - tx : tx) * scale;
    const y = key[1] + pitch * (finger === 4 ? THUMB_REST : REST) - (ty - TOP) * scale;
    return {
      right,
      finger,
      // translateZ: a layer of its own that stays sharp at any size (app.css, sharp-layer)
      move: `translate(${f1(x)}px, ${f1(y)}px) translateZ(0)${right ? " scale(-1, 1)" : ""}`,
    };
  });
  // the finger in use, in its key's colour; the thumb on the space bar in the thumb's
  const litColor = $derived(hand ? colorOf(hand.finger === 4 ? "th" : (FINGERS[hand.right ? 7 - hand.finger : hand.finger] ?? "")) : "");
</script>

<!-- One layer drawn once; a key only moves it and swaps which finger is lit. -->
<!-- clipped to the board and faded out at its lower edge, so the hand never runs into the footer under it -->
<div
  aria-hidden="true"
  data-hand-layer
  class="pointer-events-none absolute inset-0 z-10 overflow-hidden rounded-[18px]"
  style:mask-image={FADE}
>
  {#if scale}
    <div
      class="absolute top-0 left-0 origin-center {hand ? '' : 'invisible'}"
      style:width="{100 * scale}px"
      style:height="{96 * scale}px"
      style:transform={hand?.move}
    >
      <svg viewBox="0 {TOP} 100 96" class="size-full overflow-visible [filter:drop-shadow(0_2px_3px_rgb(0_0_0/.35))]">
        <defs>
          <!-- the finger in use: its colour from the tip, fading into the skin before the palm -->
          <linearGradient id="hand-lit" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0.45" stop-color={litColor} />
            <stop offset="1" stop-color={skin} />
          </linearGradient>
        </defs>
        <!-- the outline first, every part stroked twice as wide as it shows: the fill over it hides the inner half, so
             only the hand's outer edge stays, and none where the parts meet -->
        {#each PATHS as d, i (i)}
          <path {d} fill="none" stroke={hand?.finger === i ? rim : edge} stroke-width={(hand?.finger === i ? RIM : 1.2) * 2} />
        {/each}
        <path transform="translate(0 6) rotate(48 71 66)" d={THUMB} fill="none" stroke={hand?.finger === 4 ? rim : edge} stroke-width={(hand?.finger === 4 ? RIM : 1.2) * 2} />
        <path transform="translate(0 6)" d={PALM} fill="none" stroke={edge} stroke-width="2.4" />
        {#each PATHS as d, i (i)}
          <path {d} fill={hand?.finger === i ? "url(#hand-lit)" : skin} />
        {/each}
        <path transform="translate(0 6) rotate(48 71 66)" d={THUMB} fill={hand?.finger === 4 ? "url(#hand-lit)" : skin} />
        <path transform="translate(0 6)" d={PALM} fill={skin} />
      </svg>
    </div>
  {/if}
</div>
