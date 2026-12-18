<script lang="ts">
  // The page's short messages, low over the footer, clear of the text and the
  // mode's controls: they rise in and fade away.
  import { fade, fly } from "svelte/transition";
  import { ease, ms } from "../core/motion";
  import { drop, toasts } from "./messages.svelte";
</script>

<div class="pointer-events-none fixed inset-x-0 bottom-16 z-30 flex flex-col-reverse items-center gap-2" aria-live="polite">
  {#each toasts as t (t.id)}
    <div
      class="pointer-events-auto flex items-center gap-3 rounded-xl border border-line bg-raised px-4 py-2 text-sm text-ink shadow-lg"
      in:fly={{ y: 8, duration: ms(100), easing: ease }}
      out:fade={{ duration: ms(100), easing: ease }}
    >
      <span>{t.text}</span>
      {#if t.action}
        <button
          type="button"
          class="rounded-md bg-accent/15 px-2 py-0.5 font-medium text-accent-text hover:bg-accent/25"
          onclick={() => {
            t.action?.run();
            drop(t.id);
          }}>{t.action.label}</button
        >
      {/if}
    </div>
  {/each}
</div>
