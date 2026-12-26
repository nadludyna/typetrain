<script lang="ts">
  // The page's short messages, near the text, where the eyes are, and over nothing: in the gap between the text and the
  // board. With the keyboard hidden the round has that place, and they stand at the top, over the round. A message stays in
  // sight wherever a window too low for the page is scrolled to.
  import { quintOut } from "svelte/easing";
  import { fade } from "svelte/transition";
  import { ms } from "../core/motion";
  import { dropSeen, toasts } from "./messages.svelte";

  let { top = false, over = 0 }: {
    /** at the top, not in the gap over the board */
    top?: boolean;
    /** how high the label on the board's upper edge is, which they stand over */
    over?: number;
  } = $props();
</script>

<svelte:window onkeydowncapture={dropSeen} onpointerdowncapture={dropSeen} />

<!-- without a height of its own. In the gap the last message is in the middle, others over it: 18px are half a message. A
     gap no higher than a message has it close to the text, whose last line has room under its letters -->
<div class="pointer-events-none z-30 h-0 {top ? 'absolute inset-x-0 top-0' : 'sticky top-14 bottom-2'}">
  <div
    class="places absolute inset-x-0 {top ? 'top-2' : 'beside top-[calc(var(--kb-gap)/2+18px)] -translate-y-full snug:top-[calc(var(--kb-gap)-2px)] tiny:top-[calc(var(--kb-gap)+2px)]'}"
    style:padding-bottom={over ? `${over + 6}px` : undefined}
  >
    <div class="col-start-2 flex items-center gap-2 {top ? 'flex-col' : 'flex-col-reverse'}" aria-live="polite" data-toasts>
      {#each toasts as t (t.id)}
        <div class="floating pointer-events-auto px-4 py-2 text-center text-balance snug:py-1 tiny:py-0.5" transition:fade={{ duration: ms(180), easing: quintOut }}>{t.text}</div>
      {/each}
    </div>
  </div>
</div>

<style>
  .places {
    --clear: 0px;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(var(--clear), 1fr);
  }
  /* in the middle, or as far to the left of it as the handle on the board's edge needs: on a small board they would meet */
  .beside {
    --clear: calc(var(--past-corner) + var(--handle) + 8px);
  }
</style>
