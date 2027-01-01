<script lang="ts">
  // The row over Reinforce's text: the level and how many of the most common words it has (practice.ts, internal/levels). A
  // level just passed stays, full, until the next round is there.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { marks } from "./marks.svelte";
  import Top from "./Top.svelte";

  const { finished: _ }: { finished: boolean } = $props();

  const at = $derived(marks.passed ?? app.practice?.standing.level);
  const words = $derived(at && app.practice?.wordLevels[at - 1]);
  const fill = $derived(marks.passed ? 100 : (marks.fill ?? app.practice?.standing.fill ?? 0));
</script>

{#if at}<Top name={T.level.at(at)} {fill} ink="var(--good-round)" of={words ? T.level.words(words) : ""} />{/if}
