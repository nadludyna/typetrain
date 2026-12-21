<script lang="ts">
  // A message above the board, between two rounds: a title on the text's first line, a sentence or two and the keys
  // that go on. It stays until one of them is pressed.
  import type { Snippet } from "svelte";

  let { title, children, keys }: { title: string; children: Snippet; keys?: Snippet } = $props();
</script>

<div class="flex flex-col items-start gap-3 pt-(--head-room) short:gap-1.5 phone:pt-0">
  <h2 class="text-[36px] leading-[1.1] font-semibold tracking-[-0.02em] text-balance short:text-[30px] max-md:text-[28px]">{title}</h2>
  {@render children()}
  {#if keys}<div class="mt-1 flex items-center gap-6 text-[15px] font-medium text-sub">{@render keys()}</div>{/if}
</div>
