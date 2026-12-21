<script lang="ts">
  // What stands in the text's place when there is no text to type: a title, a sentence or two, and the keys that go
  // on, on the text's own left edge. The board under it stays where it is.
  import type { Snippet } from "svelte";

  let { title, children, keys }: { title: string; children: Snippet; keys?: Snippet } = $props();
</script>

<div class="flex h-(--text-room) flex-none flex-col justify-end phone:h-auto">
  <div class="enter flex flex-col items-start gap-4 short:gap-2">
    <h2 class="text-[44px] leading-[1.05] font-semibold tracking-[-0.02em] text-balance short:text-[34px] max-md:text-[30px]">{title}</h2>
    {@render children()}
    {#if keys}<div class="mt-1 flex items-center gap-6 font-mono text-[14px] font-medium text-sub">{@render keys()}</div>{/if}
  </div>
</div>
