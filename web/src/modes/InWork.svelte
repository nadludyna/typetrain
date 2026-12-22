<script lang="ts">
  // The state of Learn in a few words, where the board is hidden or too small to read the keys: the letter in progress
  // with its level, and in a tiny window also how many letters are open. A click opens the stats.
  import { fingerColor } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { learnTarget, liveLevel } from "./learn";

  const letter = $derived(learnTarget()?.letter);
  const open = $derived(app.learn ? T.letter.openOf(app.learn.unlocked, app.learn.letters.length) : "");
</script>

{#if letter}
  <button
    type="button"
    class="ctl -m-1 -ml-2 flex items-center gap-2 rounded-md px-2 py-1 text-base whitespace-nowrap"
    aria-label="{open}. {T.nav.stats}"
    onclick={() => (app.statsOpen = true)}
  >
    <b class="finger-text font-semibold" style:--finger={fingerColor(letter.char)}>{letter.char.toUpperCase()}</b><span>{liveLevel(letter)}%</span>
    <span class="hidden tiny:inline" aria-hidden="true">·</span><span class="hidden tiny:inline">{open}</span>
  </button>
{/if}
