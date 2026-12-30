<script lang="ts">
  // The row over Reinforce's text: where the typist is. The word level, how many of the most common words the text has, and
  // the speed goal once the first rounds have measured it. The rounds move both (internal/modes/practice), so they are not
  // buttons.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { speedGoal } from "./practice";

  let {}: { fresh: string } = $props(); // no letter opens here

  const level = $derived(app.practice?.wordLevels[app.practice.standing.level - 1]);
  const goal = $derived(speedGoal());
</script>

<div class="options">
  {#if level !== undefined}<span data-level>{T.level.name(level)}</span>{/if}
  {#if goal !== undefined}<span>{T.settings.goal} <b data-goal>{goal}</b> {T.live.wpm}</span>{/if}
</div>

<style>
  .options {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 30px;
    color: var(--sub);
    font: 500 15px/20px var(--font-ui);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  /* in the colour of the words typed at this speed */
  b {
    color: var(--speed);
    font-weight: 600;
  }
</style>
