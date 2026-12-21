<script lang="ts">
  // The page's short messages, in the footer's place, whose key hints make way for them (ui/Footer.svelte), so a
  // message covers neither the text nor the board.
  import { fade } from "svelte/transition";
  import { ease, ms } from "../core/motion";
  import { dropSeen, toasts } from "./messages.svelte";
</script>

<svelte:window onkeydowncapture={dropSeen} onpointerdowncapture={dropSeen} />

<div class="tier pointer-events-none fixed inset-x-0 bottom-5 z-30 flex flex-col-reverse items-center gap-2 px-4 snug:bottom-1 tiny:bottom-0" aria-live="polite" data-toasts>
  {#each toasts as t (t.id)}
    <div
      class="floating pointer-events-auto px-4 py-2 text-center text-balance"
      in:fade={{ duration: ms(140), easing: ease }}
      out:fade={{ duration: ms(140), easing: ease }}>{t.text}</div
    >
  {/each}
</div>
