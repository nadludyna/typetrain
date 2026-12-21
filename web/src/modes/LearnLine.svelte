<script lang="ts">
  // Learn's words over the board: what the letter in work must reach and what opens then, and how many letters are
  // open. The board shows the same on its keys; here it is said. While a round is typed the words step back.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { learnNote, learnTarget, liveLevel } from "./learn";

  let { quiet = false }: { quiet?: boolean } = $props();

  const learn = $derived(app.learn);
  const target = $derived(learnTarget());
</script>

{#if learn && target}
  <div class="calm flex h-9 items-center justify-between gap-6 text-[15px] font-medium text-sub {quiet ? 'away' : ''}" data-learn-line>
    <span class="min-w-0 truncate">{learnNote(target.letter, liveLevel(target.letter))}</span>
    <span class="shrink-0">{T.letter.openOf(learn.unlocked, learn.letters.length)}</span>
  </div>
{/if}
