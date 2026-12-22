<script lang="ts">
  // The page's short messages, in the footer's place, whose key hints make way for them (ui/Footer.svelte), so a
  // message covers neither the text nor the board. While the stats are open they stand at the left, clear of the words in
  // the right corner (screens/Data.svelte): what a message is about may be done there again. A window that shows no footer
  // has the header at its edge, or near it: a message stands over that one, as the modes must stay free to click.
  import { fade } from "svelte/transition";
  import { ease, ms } from "../core/motion";
  import { dropSeen, toasts } from "./messages.svelte";

  let { stats }: { /** the stats are on the screen */ stats: boolean } = $props();

  let lift = $state(0); // px from the window's lower edge to over the header; 0 where the footer is in sight
  function place() {
    const [header, footer] = ["header", "footer"].map((el) => document.querySelector(`body > * ${el}`)?.getBoundingClientRect());
    lift = toasts.length && header && footer && footer.bottom > innerHeight + 1 ? Math.max(0, innerHeight - header.top + 8) : 0;
  }
  $effect(place);
</script>

<svelte:window onkeydowncapture={dropSeen} onpointerdowncapture={dropSeen} onscroll={place} onresize={place} />

<div
  class="tier pointer-events-none fixed inset-x-0 bottom-5 z-30 mx-auto flex max-w-[calc(var(--board-w)*1px+64px)] flex-col-reverse gap-2 px-8 max-sm:px-4 snug:bottom-1 tiny:bottom-0 {stats ? 'items-start sm:pr-[325px]' : 'items-center'}"
  style:bottom={lift ? `calc(${lift}px / var(--zoom))` : undefined}
  aria-live="polite"
  data-toasts
>
  {#each toasts as t (t.id)}
    <div
      class="floating pointer-events-auto px-4 py-2 text-center text-balance snug:py-1.5"
      in:fade={{ duration: ms(140), easing: ease }}
      out:fade={{ duration: ms(140), easing: ease }}>{t.text}</div
    >
  {/each}
</div>
