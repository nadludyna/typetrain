<script lang="ts" module>
  import { FIELD, KEY_HEIGHT, strew } from "./strew";

  const SEED = 45; // about as many keys at each side, not mirrored, none in a column
  const THINGS = strew(SEED, 400);
</script>

<script lang="ts">
  import { app } from "../core/state.svelte";
  import { keepClear } from "./strew";
</script>

<!-- The page's quiet backdrop, for cosiness: keys, plus signs and dots strewn over all the room round the screen,
     thin lines in the accent, faint and still (ui/strew.ts); on paper the accent is pale, so they are drawn stronger there (--strew). One picture drawn on the page itself, not a layer of
     its own: a layer the size of the window is put together again on each frame of typing. It steps back while you
     type and for the stats, which take the whole width. It is there at every zoom and in every window a computer has: only
     what would touch the page's own parts is left out, so a narrow window simply shows fewer things. A phone, whose
     page scrolls under it, has none. -->
<svg
  use:keepClear={THINGS}
  aria-hidden="true"
  viewBox="0 0 {FIELD.width} {FIELD.height}"
  preserveAspectRatio="xMidYMid slice"
  class="calm pointer-events-none fixed inset-0 -z-10 size-full font-mono text-accent-text [--strew:1] max-md:hidden [[data-theme=light]_&]:[--strew:2.4] {app.calm || app.statsOpen ? 'away' : ''}"
  fill="none"
  stroke="currentColor"
  stroke-linecap="round"
>
  {#each THINGS as t, i (i)}
    {#if t.kind === "key"}
      <!-- a key seen from above: its body, and the top it is pressed on -->
      <g
        transform="translate({t.x.toFixed(1)} {t.y.toFixed(1)}) rotate({t.tilt.toFixed(1)}) scale({t.size}) translate({-t.width / 2} {-KEY_HEIGHT / 2})"
        style:opacity="calc({t.opacity.toFixed(2)} * var(--strew))"
        stroke-width={(1.5 / Math.sqrt(t.size)).toFixed(2)}
      >
        <rect x="0.75" y="0.75" width={t.width - 1.5} height={KEY_HEIGHT - 1.5} rx="8" />
        <rect x="4.75" y="3.75" width={t.width - 9.5} height="25" rx="5" stroke-opacity="0.7" />
        <text x="10" y="19" font-size={t.label.length > 1 ? 9 : 12} font-weight="600" fill="currentColor" stroke="none"
          >{t.label}</text
        >
      </g>
    {:else if t.kind === "dot"}
      <circle cx={t.x.toFixed(1)} cy={t.y.toFixed(1)} r={t.size.toFixed(1)} fill="currentColor" style:opacity="calc({t.opacity.toFixed(2)} * var(--strew))" stroke="none" />
    {:else}
      <path
        d="M{(t.x - 3 * t.size).toFixed(1)} {t.y.toFixed(1)}h{(6 * t.size).toFixed(1)}M{t.x.toFixed(1)} {(t.y - 3 * t.size).toFixed(1)}v{(6 * t.size).toFixed(1)}"
        style:opacity="calc({t.opacity.toFixed(2)} * var(--strew))"
        stroke-width="1.3"
      />
    {/if}
  {/each}
</svg>
