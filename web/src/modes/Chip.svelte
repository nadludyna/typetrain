<script lang="ts">
  // A change a round made, or a best, said as words in their colour: no box round them.
  import type { Chip } from "./look";

  let { chip }: { chip: Chip } = $props();
</script>

<span class="font-mono text-sm font-semibold whitespace-nowrap {chip.tone}">{chip.text}</span>
