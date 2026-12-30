<script lang="ts">
  // The key that shows or hides the fingertips on the keyboard (Fingers.svelte), left of the hide-keyboard key on the
  // bottom row.
  import { T } from "../core/texts.svelte";
  import KeyButton from "../ui/KeyButton.svelte";
  import { once } from "../ui/once";

  let { shown, press }: { /** the fingertips are on the board */ shown: boolean; press: () => void } = $props();
  const does = $derived(shown ? T.hands.hide : T.hands.show);
</script>

<!-- the icon "hand" of Lucide (lucide.dev, ISC licence) -->
<KeyButton strong={shown} hint={{ text: does, keys: "alt h" }} aria-label={does} aria-pressed={shown} aria-keyshortcuts="Alt+H" onclick={once(press)}>
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
    ><path d="M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2" /><path d="M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2" /><path d="M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8" /><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" /></svg
  >
</KeyButton>
