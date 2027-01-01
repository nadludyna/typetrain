<script lang="ts">
  // The row over Learn's text: the letter the round is about and how many are learned. Which ones are open, and where they are,
  // is what the keyboard shows.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { inkOf } from "./learn";
  import { marks } from "./marks.svelte";
  import Top from "./Top.svelte";

  const { finished: _ }: { finished: boolean } = $props();

  const letters = $derived(app.learn?.letters ?? []);
  const about = $derived(marks.aim?.letter || app.learn?.focus || "");
  const fill = $derived(marks.letter ?? letters.find((l) => l.char === about)?.level ?? 0);
  const learned = $derived(letters.filter((l) => (l.char === about ? fill : l.level) >= 100).length);
</script>

{#if about}<Top name={T.aim.letter(about)} {fill} ink={inkOf(about)} of={T.aim.learned(learned, letters.length)} />{/if}
