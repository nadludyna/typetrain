<script lang="ts">
  // The page's short messages, near the text, where the eyes are, and over nothing: in the gap between the text and the
  // board. With the keyboard hidden the round has that place, and they stand at the top, over the round. A message stays
  // in sight wherever a window too low for the page is scrolled to.
  import { fade } from "svelte/transition";
  import { ease, ms } from "../core/motion";
  import { dropSeen, toasts } from "./messages.svelte";

  let { top = false }: { /** at the top, not in the gap over the board */ top?: boolean } = $props();
</script>

<svelte:window onkeydowncapture={dropSeen} onpointerdowncapture={dropSeen} />

<!-- without a height of its own. In the gap the last message is in the middle, others over it: 18px are half a message -->
<div class="pointer-events-none z-30 h-0 {top ? 'absolute inset-x-0 top-0' : 'sticky top-14 bottom-[calc(var(--strip)+8px)]'}">
  <div
    class="absolute inset-x-0 flex items-center gap-2 {top ? 'top-2 flex-col' : 'top-[calc(var(--kb-gap)/2+18px)] -translate-y-full flex-col-reverse'}"
    aria-live="polite"
    data-toasts
  >
    {#each toasts as t (t.id)}
      <div class="floating pointer-events-auto px-4 py-2 text-center text-balance snug:py-1.5 tiny:py-1" in:fade={{ duration: ms(140), easing: ease }} out:fade={{ duration: ms(140), easing: ease }}>{t.text}</div>
    {/each}
  </div>
</div>
