<script lang="ts">
  // The key that hides the keyboard, in its bottom right corner, where the keyboard of a tablet has the same one. With the
  // keyboard hidden it is all that is left of it, and shows it again. Its arrow says which way the keyboard goes.
  import { T } from "../core/texts.svelte";
  import KeyButton from "../ui/KeyButton.svelte";
  import { once } from "../ui/once";

  let { shown, press }: { /** the keyboard is on the page */ shown: boolean; press: () => void } = $props();
  const does = $derived(shown ? T.keyboard.hide : T.keyboard.show);
</script>

<KeyButton hint={{ text: does, keys: "alt k" }} aria-label={does} aria-keyshortcuts="Alt+K" onclick={once(press)}>
  <span class="flex items-center gap-2">
    <svg width="27" height="18" viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"
      ><rect x="1" y="1.2" width="22" height="13.6" rx="3" /><path d="M5.5 5.6h.01M9.8 5.6h.01M14.2 5.6h.01M18.5 5.6h.01M8 10.6h8" stroke-width="2" /></svg
    ><svg class={["arrow", { up: !shown }]} width="14" height="8" viewBox="0 0 12 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
      ><path d="M1.5 1.2 6 5.6 10.5 1.2" /></svg
    >
  </span>
</KeyButton>

<style>
  .arrow {
    transition: rotate 240ms var(--ease);
  }
  .up {
    rotate: 180deg;
  }
</style>
