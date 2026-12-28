<script lang="ts">
  // The state of Learn in a few words, where the board is hidden or too small to read the keys: the letter in progress
  // with its level, and in a tiny window also how many letters are open. A click opens the stats. The accessible name
  // begins with the visible text, so the button can be called by it in voice control (WCAG 2.5.3).
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { learnTarget, liveLevel } from "./learn";

  const letter = $derived(learnTarget()?.letter);
  const name = $derived(letter?.char.toUpperCase());
  const level = $derived(letter && `${liveLevel(letter)}%`);
  const open = $derived(app.learn ? T.letter.openOf(app.learn.unlocked, app.learn.letters.length) : "");
</script>

{#if letter}
  <button
    type="button"
    class="ctl -m-1 -ml-2 flex items-center gap-2 rounded-md px-2 py-1 text-base whitespace-nowrap"
    aria-label="{name} {level}, {open}. {T.nav.stats}"
    onclick={() => (app.over = "stats")}
  >
    <b class="font-semibold text-ink">{name}</b>
    <span>{level}</span>
    <span class="hidden tiny:inline" aria-hidden="true">·</span><span class="hidden tiny:inline">{open}</span>
  </button>
{/if}
