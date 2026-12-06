<script lang="ts" module>
  // The page's quiet backdrop, for cosiness: small things strewn over the
  // whole page, so the screen sits on a field rather than in a frame. Strewn
  // the way things fall, not laid out: thicker in a few patches, thin between
  // them, keys of different sizes, a different number at each side, some
  // over the window's edge. Everything lies out at the sides: the middle,
  // where the text and the keyboard stand, stays clear, so nothing competes
  // with the text. Every key has its letter; a blank one read as a glitch. The header and the footer stand on
  // surfaces of their own, so the field lies between them. Thin lines in the accent, faint, laid out once from a
  // fixed seed (the same every visit), still; a window with no room at the sides has none of it. Drawn on the
  // page itself, not on a layer of its own: a second layer the size of the window made the browser put the whole
  // page together from three such layers on every frame of typing.

  type Kind = "dot" | "plus" | "key";
  type Thing = { x: number; y: number; kind: Kind; o: number; s: number; tilt: number; label: string };

  const LABELS = ["Q", "W", "E", "R", "T", "A", "Z", "X", "~", "?", "%", "&", "@", "#", "!", ";", "7", "tab", "ctrl", "alt", "shift", "enter", "caps", "esc", "fn"];

  function seeded(seed: number) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function thing(r: () => number, x: number, y: number, kinds: [Kind, number][], strength: number): Thing {
    const k = r();
    let kind: Kind = "dot";
    for (const [name, upTo] of kinds) {
      if (k < upTo) {
        kind = name;
        break;
      }
    }
    return {
      x,
      y,
      kind,
      o: (0.14 + r() * 0.14) * strength,
      s: 1 + r() * 1.3,
      tilt: (r() - 0.5) * 40,
      label: LABELS[Math.floor(r() * LABELS.length)] ?? "Q",
    };
  }

  const SEED = 1475; // a seed with a different number of keys at each side, one over each edge, none in a column
  const WIDE = 2.1; // how much wider than tall the field is, so spacing looks even
  const SIDE = 38.5; // how far from the middle (in % of the width) the clear column reaches: the widest content at 1366 px, and half a key

  /** field strews things over the page (x, y in %): thick in a few patches, thin between them, never two too close. */
  function field(seed: number, count: number) {
    const r = seeded(seed);
    const patches = Array.from({ length: 5 }, () => ({ x: r() * 100, y: r() * 100, size: 14 + r() * 22 }));
    // how thick the strewing is at a spot, from 0.15 between the patches to 1 in them
    const thick = (x: number, y: number) =>
      Math.min(1, 0.15 + patches.reduce((sum, p) => sum + Math.exp(-(((x - p.x) * WIDE) ** 2 + (y - p.y) ** 2) / p.size ** 2), 0));
    const out: (Thing & { gap: number })[] = [];
    for (let tries = 0; out.length < count && tries < 20000; tries++) {
      const x = 0.5 + r() * 99; // at most half a key over the window's edge
      const y = 3 + r() * 94;
      const t = thick(x, y);
      if (r() > t) continue;
      const gap = 6 + (1 - t) * 10;
      if (!out.every((o) => Math.hypot((o.x - x) * WIDE, o.y - y) > Math.max(gap, o.gap))) continue;
      if (Math.abs(x - 50) <= SIDE) continue;
      out.push({ gap, ...thing(r, x, y, [["key", 0.35], ["plus", 0.65], ["dot", 1]], 1) });
    }
    // no two keys with the same label
    const labels = [...LABELS].sort(() => r() - 0.5);
    out.filter((t) => t.kind === "key").forEach((t, i) => {
      t.label = labels[i % labels.length] ?? "Q";
    });
    return out;
  }

  const FIELD = field(SEED, 18);
</script>

<script lang="ts">
  import { app } from "../core/state.svelte";
</script>

{#snippet item(b: Thing)}
  {#if b.kind === "key"}
    {@const w = b.label.length > 1 ? 44 + b.label.length * 4 : 36}
    {@const z = 0.8 + (b.s - 1) * 0.4}
    <!-- a key seen from above: its body, and the top it is pressed on -->
    <svg
      class="absolute -translate-x-1/2 -translate-y-1/2 overflow-visible"
      style:left="{b.x.toFixed(2)}%"
      style:top="{b.y.toFixed(2)}%"
      width={(w * z).toFixed(1)}
      height={(36 * z).toFixed(1)}
      viewBox="0 0 {w} 36"
      fill="none"
      stroke="currentColor"
    >
      <g transform="rotate({b.tilt.toFixed(1)} {w / 2} 18)" stroke-opacity={b.o.toFixed(2)} stroke-width="1.5">
        <rect x="0.75" y="0.75" width={w - 1.5} height="34.5" rx="8" />
        <rect x="4.75" y="3.75" width={w - 9.5} height="25" rx="5" stroke-opacity={(b.o * 0.7).toFixed(2)} />
        <text
          x="10"
          y="19"
          font-family="Geist Mono, monospace"
          font-size={b.label.length > 1 ? 9 : 12}
          font-weight="600"
          fill="currentColor"
          fill-opacity={b.o.toFixed(2)}
          stroke="none">{b.label}</text
        >
      </g>
    </svg>
  {:else}
    <svg
      class="absolute size-5 -translate-x-1/2 -translate-y-1/2"
      style:left="{b.x.toFixed(2)}%"
      style:top="{b.y.toFixed(2)}%"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
    >
      {#if b.kind === "dot"}
        <circle cx="10" cy="10" r={b.s} fill="currentColor" fill-opacity={b.o.toFixed(2)} stroke="none" />
      {:else}
        <path d="M{10 - 3 * b.s} 10h{6 * b.s}M10 {10 - 3 * b.s}v{6 * b.s}" stroke-opacity={b.o.toFixed(2)} stroke-width="1.3" />
      {/if}
    </svg>
  {/if}
{/snippet}

<div class="calm pointer-events-none fixed inset-0 -z-10 text-accent-text contain-strict max-[1200px]:hidden {app.calm ? 'away' : ''}" aria-hidden="true">
  <!-- the stats take the whole width: the things at the sides step back for them -->
  <div class="absolute inset-x-0 top-24 bottom-20 transition-opacity duration-140 {app.statsOpen ? 'opacity-0' : ''}">{#each FIELD as b, i (i)}{@render item(b)}{/each}</div>
</div>
