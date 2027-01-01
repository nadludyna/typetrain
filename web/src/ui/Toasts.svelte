<script lang="ts">
  // The page's message: one plate in the page's strongest contrast, with a tick for what was done and a red mark for what
  // went wrong. It stands in the middle of the header, in the place of the path (ui/Header.svelte), so it covers nothing.
  import { quintOut } from "svelte/easing";
  import { fade, fly } from "svelte/transition";
  import { ms } from "../core/motion";
  import { dropSeen, toasts } from "./messages.svelte";

  const shown = $derived(toasts.at(-1));
</script>

<svelte:window onkeydowncapture={dropSeen} onpointerdowncapture={dropSeen} />

<div class="place" aria-live="polite" data-toasts>
  {#key shown?.id}
    {#if shown}
      <p class="toast" in:fly={{ y: -10, duration: ms(160), easing: quintOut }} out:fade={{ duration: ms(80) }}>
        <svg class={{ good: shown.good }} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
          ><path d={shown.good ? "M6.5 12.5l4 4 7.5-8.5" : "M12 6v7.5M12 17.9v.1"} /></svg
        >{shown.text}
      </p>
    {/if}
  {/key}
</div>

<style>
  .place {
    display: grid;
    place-items: center;
  }
  .toast {
    grid-area: 1 / 1;
    visibility: visible; /* also while the page is not there: the server may be the reason */
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 9px 20px 9px 11px;
    border-radius: var(--round);
    background: var(--ink);
    color: var(--paper);
    font-size: 17px;
    font-weight: 600;
    line-height: 22px;
    text-wrap: balance;
  }
  svg {
    width: 26px;
    flex: none;
    padding: 4px;
    border-radius: 50%;
    background: var(--bad-plate);
    color: #fff;
  }
  .good {
    background: var(--good-plate);
  }
  @media (max-height: 36em) and (orientation: landscape) {
    .toast {
      padding-block: 4px;
      font-size: 16px;
    }
  }
  @media (max-width: 47.94em) {
    .toast {
      gap: 9px;
      padding: 6px 14px 6px 8px;
      font-size: 15px;
      line-height: 18px;
    }
  }
  @media (forced-colors: active) {
    .toast {
      outline: 2px solid CanvasText;
    }
  }
</style>
