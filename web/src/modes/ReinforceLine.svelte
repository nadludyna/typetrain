<script lang="ts">
  // Practice's words over the board: the word level the rounds draw from, a picker as the goal's is, what opens the
  // next one, and the rounds at the goal behind you out of those it takes. Nothing of it changes while a round is
  // typed, so it goes while you type.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Picker from "../ui/Picker.svelte";
  import { setLevel, toNext } from "./reinforce";

  let { quiet = false }: { quiet?: boolean } = $props();

  const s = $derived(app.reinforce);
  const next = $derived(toNext());
</script>

{#if s}
  <div class="calm flex h-9 items-center gap-4 text-[15px] font-medium text-sub {quiet ? 'away' : ''}" data-level-line>
    <span class="flex shrink-0 items-center gap-2">
      <span class="lowercase">{T.level.label}</span>
      <Picker label={T.level.label} value={app.level} pick={setLevel} options={s.wordLevels.map((n, i) => ({ value: i + 1, label: T.words(n) }))} />
    </span>
    <span class="min-w-0 flex-1 truncate">{next?.said ?? T.stats.topLevel}</span>
    {#if next}
      <span class="flex shrink-0 gap-1.5" role="img" aria-label={T.standing(next.passes, next.up)}>
        {#each { length: next.up }, i (i)}<i class="h-1.5 w-8 rounded-full {i < next.passes ? 'bg-accent' : 'bg-ghost'}"></i>{/each}
      </span>
    {/if}
  </div>
{/if}
