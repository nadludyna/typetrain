<script lang="ts">
  // The key that shows or hides the hands beside Learn, standing left of the hide-keyboard key on the bottom row.
  import { T } from "../core/texts.svelte";
  import KeyButton from "../ui/KeyButton.svelte";
  import { once } from "../ui/once";

  let { shown, press }: { /** the hands are on the page */ shown: boolean; press: () => void } = $props();
  const does = $derived(shown ? T.hands.hide : T.hands.show);
</script>

<KeyButton strong={shown} hint={{ text: does, keys: "alt h" }} aria-label={does} aria-pressed={shown} aria-keyshortcuts="Alt+H" onclick={once(press)}>
  <span class="wrap">
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M18 11V6a2 2 0 0 0-4 0v4M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8" />
      <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.8-5.9-2.2L3.3 17a2 2 0 0 1 2.8-2.8L8 16" />
      {#if !shown}<line x1="3" y1="3" x2="21" y2="21" />{/if}
    </svg>
    {#if shown}<i class="dot" aria-hidden="true"></i>{/if}
  </span>
</KeyButton>

<style>
  .wrap {
    position: relative;
    display: grid;
    place-items: center;
  }
  .dot {
    position: absolute;
    top: -6px;
    right: -18px;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--accent-line);
  }
  @media (forced-colors: active) {
    .dot {
      background: Highlight;
    }
  }
</style>
