<script lang="ts">
  // The page's short messages, near the text, where the eyes are, and over nothing: in the gap between the text and the
  // board, or above the names of the fingers where a lesson has them there. With the keyboard hidden the round has that
  // place, and they stand at the top, over the round. A message stays in sight wherever a window too low for the page is
  // scrolled to.
  import { quintOut } from "svelte/easing";
  import { fade } from "svelte/transition";
  import { ms } from "../core/motion";
  import { dropSeen, toasts } from "./messages.svelte";

  let { top = false, named = false }: {
    /** at the top, not in the gap over the board */
    top?: boolean;
    /** the names of the fingers stand in the gap */
    named?: boolean;
  } = $props();
</script>

<svelte:window onkeydowncapture={dropSeen} onpointerdowncapture={dropSeen} />

<!-- without a height of its own. In the gap the last message is in the middle, others over it: 18px are half a message. A
     gap no higher than a message has it close to the text, whose last line has room under its letters -->
<div class="pointer-events-none z-30 h-0 {top ? 'absolute inset-x-0 top-0' : 'sticky top-14 bottom-[calc(var(--strip)+8px)]'}">
  <div
    class="absolute inset-x-0 flex items-center gap-2 {top ? 'top-2 flex-col' : `-translate-y-full flex-col-reverse ${named ? 'top-[calc(var(--kb-gap)-32px)]' : 'top-[calc(var(--kb-gap)/2+18px)] snug:top-[calc(var(--kb-gap)-8px)] tiny:top-[calc(var(--kb-gap)/2+18px)]'}`}"
    aria-live="polite"
    data-toasts
  >
    {#each toasts as t (t.id)}
      <div class="floating pointer-events-auto px-4 py-2 text-center text-balance snug:py-1" transition:fade={{ duration: ms(180), easing: quintOut }}>{t.text}</div>
    {/each}
  </div>
</div>
