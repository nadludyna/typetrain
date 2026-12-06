<script lang="ts">
  // One setting in the line over the text: its name, small, then the control.
  import type { Snippet } from "svelte";

  let { label, children }: { label: string; children: Snippet } = $props();
</script>

<span class="flex items-center gap-2 max-md:contents">
  <!-- on a phone, by the first line of its control when that control wraps -->
  <span class="caption text-sm whitespace-nowrap text-dim max-md:self-start max-md:pt-2">{label}</span>
  <span class="flex min-w-0 items-center gap-2">{@render children()}</span>
</span>
